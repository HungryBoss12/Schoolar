import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { samples, type State, type Tutor } from "../app/model";

export const schema = `
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT,email TEXT UNIQUE,salt TEXT,password BLOB,admin INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
 CREATE TABLE IF NOT EXISTS favorites(uid INTEGER,tutor INTEGER,PRIMARY KEY(uid,tutor));
 CREATE TABLE IF NOT EXISTS applications(id INTEGER PRIMARY KEY,subject TEXT,certificate TEXT,link TEXT,bio TEXT,hours TEXT,rate INTEGER,status TEXT);
 CREATE TABLE IF NOT EXISTS lessons(id INTEGER PRIMARY KEY AUTOINCREMENT,uid INTEGER,tutor INTEGER,start INTEGER,rate INTEGER,UNIQUE(tutor,start),UNIQUE(uid,start));
 CREATE TABLE IF NOT EXISTS exams(id INTEGER PRIMARY KEY,title TEXT,room TEXT,scheduled INTEGER,capacity INTEGER,part INTEGER DEFAULT -1,deadline INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS seats(exam INTEGER,number INTEGER,email TEXT,PRIMARY KEY(exam,number),UNIQUE(exam,email));
 CREATE TABLE IF NOT EXISTS papers(exam INTEGER,email TEXT,part INTEGER,answers TEXT,submitted INTEGER,PRIMARY KEY(exam,email,part));
`;
type Value = string | number | bigint | null | Uint8Array;
type Row = Record<string, Value>;
export interface Database {
  prepare(query: string): {
    get(...args: Value[]): Row | undefined;
    all(...args: Value[]): Row[];
    run(...args: Value[]): {
      changes: number | bigint;
      lastInsertRowid: number | bigint;
    };
  };
}
type Session = { get(): string; set(token: string): void };
export function service(
  db: Database,
  session: Session,
  hideSamples: boolean,
  authenticate?: (
    email: string,
    password: string,
    authId: string | null,
  ) => Promise<string | null>,
) {
  const sampleTutors = hideSamples ? [] : samples;
  async function current() {
    const token = session.get();

    const user = db
      .prepare(
        "SELECT id,name,email,admin FROM users JOIN sessions ON users.id=sessions.uid WHERE token=? AND expires>?",
      )
      .get(token, Date.now());
    return {
      db,
      user,

      token,
      id: Number(user?.id || 0),
      admin: !!user?.admin,
    };
  }
  async function loadState(): Promise<State> {
    const { db, user, id, admin } = await current();
    const tutors = db
      .prepare(
        "SELECT id,name,subject,certificate,bio,hours,rate FROM applications JOIN users USING(id) WHERE status='approved'",
      )
      .all()
      .map((r) => ({ ...r })) as unknown as Tutor[];
    return {
      serverTime: Date.now(),
      user: user
        ? { id, name: String(user.name), email: String(user.email), admin }
        : null,
      tutors: [...tutors, ...sampleTutors],
      favorites: db
        .prepare("SELECT tutor FROM favorites WHERE uid=?")
        .all(id)
        .map((f) => Number(f.tutor)),
      applications: db
        .prepare(
          "SELECT applications.*,name FROM applications JOIN users USING(id) WHERE id=? OR (? AND status=?)",
        )
        .all(id, +admin, "pending")
        .map((r) => ({ ...r })) as unknown as State["applications"],
      lessons: db
        .prepare(
          "SELECT l.*,u.name student,u.email,t.name teacher,t.email contact FROM lessons l JOIN users u ON u.id=l.uid LEFT JOIN users t ON t.id=l.tutor WHERE uid=? OR tutor=? ORDER BY start",
        )
        .all(id, id)
        .map((l) => ({
          ...l,
          teacher: l.teacher || samples.find((t) => t.id === l.tutor)?.name,
          teaching: id === l.tutor,
        })) as State["lessons"],
      exams: !user
        ? []
        : (db
            .prepare(
              "SELECT * FROM exams WHERE ? OR id IN (SELECT exam FROM seats WHERE email=?) ORDER BY scheduled DESC",
            )
            .all(+admin, user.email)
            .map((e) => ({
              ...e,
              seats: db
                .prepare(
                  "SELECT number,seats.email,name FROM seats LEFT JOIN users USING(email) WHERE exam=? AND (? OR seats.email=?) ORDER BY number",
                )
                .all(e.id, +admin, user.email)
                .map((seat) => ({
                  ...seat,
                  papers: db
                    .prepare(
                      "SELECT part,answers,submitted FROM papers WHERE exam=? AND email=?",
                    )
                    .all(e.id, seat.email)
                    .map((p) => ({
                      ...p,
                      answers: JSON.parse(String(p.answers)),
                    })),
                })),
            })) as State["exams"]),
    };
  }
  async function busySlots(tutor: number) {
    const { db, id } = await current();
    return db
      .prepare(
        "SELECT start FROM lessons WHERE start>? AND (tutor IN (?,?) OR uid IN (?,?))",
      )
      .all(Date.now(), tutor, id, tutor, id)
      .map((r) => Number(r.start));
  }
  async function act(
    form: FormData,
  ): Promise<{ error?: string; state?: State }> {
    const { db, user, id, admin, token } = await current();
    const value = (key: string) => String(form.get(key) ?? "").trim();
    const action = value("action"),
      target = Number(value("id"));
    const error = (error: string) => ({ error });
    const tutor = () =>
      sampleTutors.find((t) => t.id === target) ||
      db
        .prepare("SELECT * FROM applications WHERE id=? AND status='approved'")
        .get(target);
    if (["forgot", "resend", "reset", "confirm", "google"].includes(action))
      return error(
        "Email links and Google sign-in need Supabase. Use your local password to log in.",
      );
    if (action === "signup" || action === "login") {
      const email = value("email").toLowerCase(),
        name = value("name"),
        password = String(form.get("password") ?? "");
      if (
        !/^\S+@\S+\.\S+$/.test(email) ||
        email.length > 254 ||
        password.length < 8 ||
        password.length > 256
      )
        return error("Enter a valid email and a password of 8–256 characters.");
      const account = db
        .prepare("SELECT * FROM users WHERE email=?")
        .get(email);
      const signup = action === "signup";
      if (signup && (!name || name.length > 60))
        return error("Enter your full name.");
      if (signup && account)
        return error(
          "Could not create an account. Try logging in or resetting your password.",
        );
      const invalid = () => error("Incorrect email or password.");
      if (!signup && !account) return invalid();
      let uid = Number(account?.id);
      const authId = account?.auth_id ? String(account.auth_id) : null;
      if (!authId) {
        const salt = String(account?.salt || randomBytes(16).toString("hex"));
        if (!authenticate || account) {
          const hash = (await promisify(scrypt)(password, salt, 64)) as Buffer;
          if (
            account &&
            (!account.password ||
              !timingSafeEqual(
                hash,
                new Uint8Array(account.password as Uint8Array),
              ))
          )
            return invalid();
          if (signup) {
            const created = db
              .prepare(
                "INSERT OR IGNORE INTO users(name,email,salt,password) VALUES(?,?,?,?)",
              )
              .run(name, email, salt, hash);
            if (!created.changes)
              return error(
                "Could not create an account. Try logging in or resetting your password.",
              );
            uid = Number(created.lastInsertRowid);
          }
        }
      }
      if (authenticate) {
        const linked = await authenticate(email, password, authId);
        if (!linked) return invalid();
        if (signup)
          uid = Number(
            db
              .prepare("insert into users(name,email,auth_id) values(?,?,?)")
              .run(name, email, linked).lastInsertRowid,
          );
        else if (!authId)
          db.prepare(
            "update users set auth_id=?,password=null,salt=null where id=?",
          ).run(linked, uid);
      }
      return startSession(uid);
    } else if (action === "logout") {
      db.prepare("DELETE FROM sessions WHERE token=?").run(token);
      session.set("");
    } else if (!user) return error("Please log in again.");
    else if (action === "save" && tutor()) {
      db.prepare(
        value("saved") === "yes"
          ? "INSERT OR IGNORE INTO favorites VALUES(?,?)"
          : "DELETE FROM favorites WHERE uid=? AND tutor=?",
      ).run(id, target);
    } else if (action === "apply") {
      const { subject, certificate, link, bio } = Object.fromEntries(
        ["subject", "certificate", "link", "bio"].map((k) => [k, value(k)]),
      );
      const hours = form.getAll("hours").map(String),
        rate = Number(value("rate"));
      if (
        !subject ||
        subject.length > 50 ||
        !certificate ||
        certificate.length > 100 ||
        !bio ||
        bio.length > 500 ||
        !/^https:\/\/[^\s]+$/.test(link) ||
        !URL.canParse(link) ||
        link.length > 1000 ||
        !hours.length ||
        !hours.every((h) => /^([0-9]|1[0-9]|2[0-3])$/.test(h)) ||
        !Number.isInteger(rate) ||
        rate < 1 ||
        rate > 500
      )
        return error(
          "Check all fields and select at least one available hour. Use an HTTPS certificate link.",
        );
      if (
        !db
          .prepare(
            "INSERT INTO applications VALUES(?,?,?,?,?,?,?,'pending') ON CONFLICT(id) DO UPDATE SET subject=excluded.subject,certificate=excluded.certificate,link=excluded.link,bio=excluded.bio,hours=excluded.hours,rate=excluded.rate,status='pending' WHERE status='declined'",
          )
          .run(id, subject, certificate, link, bio, hours.join(","), rate)
          .changes
      )
        return error("You already have an application.");
    } else if (action === "review" && admin && target !== id) {
      db.prepare(
        "UPDATE applications SET status=? WHERE id=? AND status='pending'",
      ).run(value("decision") === "approve" ? "approved" : "declined", target);
    } else if (action === "book") {
      const start = Number(value("start")),
        teacher = tutor();
      if (
        !teacher ||
        target === id ||
        !(start > Date.now() && start < Date.now() + 15 * 86400000) ||
        start % 3600000 ||
        !String(teacher.hours)
          .split(",")
          .includes(String(new Date(start).getUTCHours()))
      )
        return error("Choose another tutor or a future time.");
      if (
        !db
          .prepare(
            "INSERT OR IGNORE INTO lessons(uid,tutor,start,rate) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM lessons WHERE start=? AND (uid=? OR tutor=?))",
          )
          .run(id, target, start, teacher.rate, start, target, id).changes
      )
        return error("That time is already booked. Pick another slot.");
    } else if (action === "cancel") {
      db.prepare(
        "DELETE FROM lessons WHERE id=? AND (uid=? OR tutor=?) AND start>?",
      ).run(target, id, id, Date.now());
    } else if (action === "schedule" && admin) {
      const title = value("title"),
        room = value("room"),
        scheduled = Number(value("date")),
        capacity = Number(value("capacity"));
      if (
        !title ||
        !room ||
        title.length > 80 ||
        room.length > 50 ||
        !Number.isInteger(capacity) ||
        capacity < 1 ||
        capacity > 200 ||
        !(scheduled > 0 && scheduled < 8640000000000000)
      )
        return error("Check your exam details.");
      db.prepare(
        "INSERT INTO exams(title,room,scheduled,capacity) VALUES(?,?,?,?)",
      ).run(title, room, scheduled, capacity);
    } else if (action === "seat" && admin) {
      const email = value("email").toLowerCase(),
        number = Number(value("number"));
      if (
        !Number.isInteger(number) ||
        number < 1 ||
        email.length > 254 ||
        !/^\S+@\S+\.\S+$/.test(email)
      )
        return error("Check the student email and seat.");
      if (
        !db.prepare("SELECT 1 FROM users WHERE email=? AND admin=0").get(email)
      )
        return error("Use the email of a registered student account.");
      if (
        !db
          .prepare(
            "INSERT OR IGNORE INTO seats SELECT id,?,? FROM exams WHERE id=? AND part=-1 AND capacity>=?",
          )
          .run(number, email, target, number).changes
      )
        return error("Seat or student already assigned, or seating closed.");
    } else if (action === "unseat" && admin) {
      db.prepare(
        "DELETE FROM seats WHERE exam=? AND number=? AND exam IN (SELECT id FROM exams WHERE part=-1)",
      ).run(target, Number(value("number")));
    } else if (action === "advance" && admin) {
      const part = Number(value("part")),
        minutes = Number(value("minutes"));
      if (
        !Number.isInteger(part) ||
        part < 0 ||
        part > 4 ||
        !Number.isInteger(minutes) ||
        minutes < 1 ||
        minutes > 180
      )
        return error("Choose 1 to 180 minutes.");
      if (
        !db
          .prepare(
            "UPDATE exams SET part=?,deadline=? WHERE id=? AND part=? AND EXISTS (SELECT 1 FROM seats WHERE exam=?)",
          )
          .run(part, Date.now() + minutes * 60000, target, part - 1, target)
          .changes
      )
        return error("Assign seats first or refresh the sitting.");
    } else if (action === "paper") {
      const part = Number(value("part")),
        submitted = +(value("final") === "yes");
      if (!Number.isInteger(part) || part < 0 || part > 2)
        return error("Invalid section.");
      const answers = Array.from({ length: part === 2 ? 2 : 40 }, (_, i) =>
        value("q" + i).slice(0, part === 2 ? 20000 : 100),
      );
      if (
        !db
          .prepare(
            "INSERT INTO papers SELECT exam,email,part,?,? FROM seats JOIN exams ON exam=id WHERE exam=? AND email=? AND part=? AND deadline>? ON CONFLICT(exam,email,part) DO UPDATE SET answers=excluded.answers,submitted=excluded.submitted WHERE papers.submitted=0",
          )
          .run(
            JSON.stringify(answers),
            submitted,
            target,
            user.email,
            part,
            Date.now(),
          ).changes
      )
        return error("This section has closed or was already submitted.");
      return {};
    } else return error("Unable to complete this request.");
    return { state: await loadState() };
  }

  async function startSession(uid: number) {
    const key = randomBytes(32).toString("hex");
    db.prepare("DELETE FROM sessions WHERE token=? OR expires<=?").run(
      session.get(),
      Date.now(),
    );
    db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
      key,
      uid,
      Date.now() + 2592000000,
    );
    session.set(key);
    return { state: await loadState() };
  }
  return { act, loadState, busySlots, startSession };
}
