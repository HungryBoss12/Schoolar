import { readWeekly } from "../../booking";
import { useState } from "react";
import {
  PlusIcon,
  CaretRightIcon,
  ArrowUpRightIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import {
  listAdmins,
  createAdminAccount,
  promoteAdmin,
  switchAdmin,
  setAdminBan,
  revokeAdmin,
  type AdminAccount,
} from "../../admin-hierarchy";
import {
  listAdminUsers,
  viewAdminProfile,
  updateUserProfile,
  setUserBan,
  type AdminUserRow,
} from "../../admin-users";
import {
  listInbox,
  getInboxItem,
  reviewTutorSubmission,
  signedCertificateUrl,
  setTutorPublished,
  collectLinks,
  type InboxFilter,
} from "../../admin-inbox";
import {
  Badge,
  Grid,
  RecordRow,
  Person,
  Drawer,
  Confirm,
  Heading,
  Search,
  Empty,
  Tabs,
  useData,
  useAction,
  date,
  fmt,
  words,
  type Scope,
} from "./ui";
import { toast } from "sonner";
type Refresh = { refresh: () => void };
type Close = Refresh & { close: () => void };
type Access = "padmin" | "tadmin";
function matches(q: string, ...values: unknown[]) {
  return values.join(" ").toLowerCase().includes(q.trim().toLowerCase());
}
function AccessField({
  value,
  set,
}: {
  value: Access;
  set: (r: Access) => void;
}) {
  return (
    <label>
      Admin role
      <select value={value} onChange={(e) => set(e.target.value as Access)}>
        <option value="padmin">PAdmin · Tutoring</option>
        <option value="tadmin">TAdmin · Testing</option>
      </select>
    </label>
  );
}
function AddAdmin({ close, refresh, self }: Close & { self: string }) {
  const [mode, tab] = useState("New account"),
    [role, set] = useState<Access>("padmin"),
    [password, reveal] = useState("");
  const { run, busy } = useAction();
  return (
    <Drawer title="Add admin" close={close}>
      {password ? (
        <>
          <h3>Account created</h3>
          <p>Save the password before closing this drawer.</p>
          <pre>{password}</pre>
          <button className="action solid" onClick={close}>
            Done
          </button>
        </>
      ) : (
        <>
          <Tabs
            items={["New account", "Promote existing"]}
            label="Account source"
            value={mode}
            change={tab}
          />
          <form
            key={mode}
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const field = (k: string) => String(form.get(k) || "").trim();
              if (mode === "New account")
                void run(
                  async () => {
                    const result = await createAdminAccount({
                      full_name: field("name"),
                      email: field("email"),
                      password: field("password"),
                      role,
                    });
                    reveal(result.password);
                  },
                  "Admin account created.",
                  refresh,
                );
              else if (field("id").toLowerCase() === self.toLowerCase())
                toast.error("Your master role cannot be changed.");
              else
                void run(
                  () => promoteAdmin(field("id"), role),
                  "Account promoted.",
                  () => {
                    refresh();
                    close();
                  },
                );
            }}
          >
            {mode === "New account" ? (
              <>
                <label>
                  Name
                  <input required name="name" />
                </label>
                <label>
                  Email
                  <input type="email" required name="email" />
                </label>
                <label>
                  Password
                  <input
                    name="password"
                    autoComplete="new-password"
                    type="password"
                    placeholder="Leave blank to generate"
                  />
                </label>
              </>
            ) : (
              <label>
                User ID
                <input name="id" required />
              </label>
            )}
            <AccessField value={role} set={set} />
            <button className="action solid" disabled={busy}>
              {mode === "New account"
                ? "Create admin"
                : "Promote to " + (role === "padmin" ? "PAdmin" : "TAdmin")}
            </button>
          </form>
        </>
      )}
    </Drawer>
  );
}
function Suspension({
  banned,
  disabled,
  change,
}: {
  banned: boolean;
  disabled: boolean;
  change: (reason: string) => void;
}) {
  const [reason, set] = useState("");
  return banned ? (
    <button className="action" disabled={disabled} onClick={() => change("")}>
      Restore access
    </button>
  ) : (
    <>
      <label>
        Suspension reason
        <textarea value={reason} onChange={(e) => set(e.target.value)} />
      </label>
      <Confirm
        label="Suspend"
        disabled={disabled}
        question="This account will lose access until restored."
        act={() => change(reason.trim())}
      />
    </>
  );
}
function Manage({ admin: a, refresh, close }: Close & { admin: AdminAccount }) {
  const { busy, run } = useAction();
  const [role, set] = useState(a.role);
  function done() {
    refresh();
    close();
  }
  return (
    <Drawer title="Manage admin" close={close}>
      <Person name={a.full_name} email={a.email} />
      <p>Added {date(a.created_at, false)}</p>
      <AccessField value={role} set={set} />
      <button
        className="action solid"
        disabled={busy || a.role === role}
        onClick={() =>
          run(() => switchAdmin(a.id, role), "Admin role updated.", done)
        }
      >
        Save role
      </button>
      <h3>Account access</h3>
      <Suspension
        banned={a.is_banned}
        disabled={busy}
        change={(reason) =>
          run(
            () => setAdminBan(a.id, !a.is_banned, reason),
            a.is_banned ? "Access restored." : "Admin suspended.",
            done,
          )
        }
      />
      <Confirm
        label="Revoke"
        disabled={busy}
        question={
          "Remove admin permissions for " +
          (a.email || a.full_name || "this account") +
          "?"
        }
        act={() => run(() => revokeAdmin(a.id), "Admin access revoked.", done)}
      />
    </Drawer>
  );
}
export function Admins({ refresh, self }: Refresh & { self: string }) {
  const { data, error, reload } = useData(listAdmins);
  const [q, set] = useState(""),
    [filter, tab] = useState("All"),
    [selected, open] = useState<AdminAccount | "new">();
  const rows = data?.filter(
    (a) =>
      a.id !== self &&
      ["padmin", "tadmin"].includes(a.role) &&
      (filter === "All" || filter.toLowerCase() === a.role) &&
      matches(q, a.email, a.full_name),
  );
  const state = {
    refresh: () => {
      reload();
      refresh();
    },
    close: () => open(undefined),
  };
  return (
    <>
      <Heading title="Admins" sub="Manage access to tutoring and testing.">
        <button className="action solid" onClick={() => open("new")}>
          <PlusIcon weight="bold" />
          Add admin
        </button>
      </Heading>
      <section className="panel">
        <div className="tools filters">
          <Search value={q} change={set} label="Search admins" />
          <Tabs
            items={["All", "PAdmin", "TAdmin"]}
            value={filter}
            change={tab}
            label="Role"
          />
        </div>
        {!rows?.length ? (
          <Empty
            text={
              q || filter !== "All"
                ? "No matching admins."
                : "No scoped admins yet."
            }
            loading={!data}
            error={error}
          />
        ) : (
          <Grid
            columns={[
              "Admin",
              "Role",
              "Ecosystem",
              "Status",
              "Last sign-in",
              "",
            ]}
          >
            {rows.map((a) => (
              <RecordRow
                key={a.id}
                open={() => open(a)}
                cells={[
                  <Person name={a.full_name} email={a.email} />,
                  a.role === "padmin" ? "PAdmin" : "TAdmin",
                  <Badge
                    value={a.role === "padmin" ? "Tutoring" : "Testing"}
                  />,
                  <Badge value={a.is_banned ? "suspended" : "active"} />,
                  date(a.last_sign_in_at),
                  <CaretRightIcon weight="bold" />,
                ]}
              />
            ))}
          </Grid>
        )}
      </section>
      {selected === "new" ? (
        <AddAdmin self={self} {...state} />
      ) : (
        selected && <Manage admin={selected} {...state} />
      )}
    </>
  );
}
function Account({ row, close, refresh }: Close & { row: AdminUserRow }) {
  const view = useData(() => viewAdminProfile(row.id));
  const { run, busy } = useAction();
  const p = view.data;
  const done = () => {
    refresh();
    close();
  };
  return (
    <Drawer title="Account details" close={close}>
      <Person name={row.full_name} email={row.email} />
      <span>
        {words(row.role)} · {row.id}
      </span>
      {!p ? (
        <Empty loading error={view.error} />
      ) : (
        <>
          <dl className="fields">
            <dt>Bookings</dt>
            <dd>{fmt(p.booking_count)}</dd>
            <dt>Attempts</dt>
            <dd>{fmt(p.attempt_count)}</dd>
          </dl>
          <details>
            <summary>Contact details</summary>
            <pre>{JSON.stringify(p.contact_details, null, 2)}</pre>
          </details>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              void run(
                () =>
                  updateUserProfile(row.id, {
                    full_name: String(form.get("name")).trim(),
                    bio: String(form.get("bio")),
                    subjects: String(form.get("subjects"))
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  }),
                "Profile saved.",
                done,
              );
            }}
          >
            <label>
              Name
              <input name="name" defaultValue={p.full_name || ""} />
            </label>
            <label>
              Bio
              <textarea name="bio" defaultValue={p.bio || ""} />
            </label>
            <label>
              Subjects
              <input
                name="subjects"
                defaultValue={p.subjects?.join(", ")}
                placeholder="Separate with commas"
              />
            </label>
            <button className="action solid" disabled={busy}>
              Save changes
            </button>
          </form>
        </>
      )}
      <h3>Account access</h3>
      <Suspension
        banned={row.is_banned}
        disabled={busy}
        change={(reason) =>
          run(
            () => setUserBan(row.id, !row.is_banned, reason),
            row.is_banned ? "Access restored." : "Account suspended.",
            done,
          )
        }
      />
    </Drawer>
  );
}
export function Directory({
  testers,
  refresh,
}: Refresh & { testers: boolean }) {
  const people = useData(listAdminUsers);
  const [q, set] = useState(""),
    [role, filter] = useState(""),
    [status, state] = useState(""),
    [sort, order] = useState("Newest"),
    [selected, open] = useState<AdminUserRow>();
  const rows = people.data
    ?.filter(
      (a) =>
        (testers ? a.role === "tester" : ["user", "tutor"].includes(a.role)) &&
        (!role || role === a.role || role === a.tutor_status) &&
        (!status || (status === "suspended") === a.is_banned) &&
        matches(q, a.email, a.full_name),
    )
    .sort((a, b) =>
      sort === "Name"
        ? (a.full_name || "").localeCompare(b.full_name || "")
        : sort === "Status"
          ? Number(a.is_banned) - Number(b.is_banned)
          : Date.parse(b.created_at) - Date.parse(a.created_at),
    );
  return (
    <>
      <Heading
        title={testers ? "Testers" : "Users & Tutors"}
        sub={
          testers
            ? "Manage exam accounts and import testers."
            : "Review tutoring accounts, profiles and access."
        }
      >
        {testers && (
          <a className="action solid" href="#import">
            <UploadSimpleIcon weight="bold" />
            Import testers
          </a>
        )}
      </Heading>
      <section className="panel">
        <div className="tools filters">
          <Search label="Search name or email" value={q} change={set} />
          {!testers && (
            <select
              aria-label="Role"
              value={role}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All roles</option>
              <option value="user">Users</option>
              <option value="tutor">Tutors</option>
              <option value="confirmed">Confirmed tutors</option>
              <option value="unconfirmed">Unconfirmed tutors</option>
            </select>
          )}
          <select
            aria-label="Status"
            value={status}
            onChange={(e) => state(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          <select
            aria-label="Sort"
            value={sort}
            onChange={(e) => order(e.target.value)}
          >
            <option>Newest</option>
            <option>Name</option>
            <option>Status</option>
          </select>
        </div>
        {!rows?.length ? (
          <Empty error={people.error} loading={!rows} />
        ) : (
          <Grid columns={["Account", "Role", "Status", "Joined", ""]}>
            {rows.map((r) => (
              <RecordRow
                key={r.id}
                open={() => open(r)}
                cells={[
                  <Person name={r.full_name} email={r.email} />,
                  words(r.role) +
                    (r.tutor_status ? " · " + words(r.tutor_status) : ""),
                  <Badge value={r.is_banned ? "suspended" : "active"} />,
                  date(r.created_at, false),
                  <CaretRightIcon weight="bold" />,
                ]}
              />
            ))}
          </Grid>
        )}
      </section>
      {selected && (
        <Account
          row={selected}
          close={() => open(undefined)}
          refresh={() => {
            refresh();
            people.reload();
          }}
        />
      )}
    </>
  );
}
function Certificate({ path, name }: { path: string; name: string }) {
  const file = useData(() => signedCertificateUrl(path), path);
  return file.data ? (
    <a className="more" href={file.data} target="_blank" rel="noreferrer">
      {name} <ArrowUpRightIcon />
    </a>
  ) : (
    <span>
      {name} · {file.error ? "Preview unavailable" : "Loading…"}
    </span>
  );
}
export function Review({ id, close, refresh }: Close & { id: string }) {
  const entry = useData(() => getInboxItem(id));
  const [reason, set] = useState(""),
    [publish, change] = useState<boolean>();
  const { run, busy } = useAction();
  const d = entry.data;
  function decide(decision: "approved" | "rejected") {
    if (!d) return;
    void run(
      () =>
        reviewTutorSubmission(
          id,
          decision,
          reason.trim(),
          publish ?? d.published,
        ),
      "Submission " + decision + ".",
      () => {
        refresh();
        close();
      },
    );
  }
  return (
    <Drawer title="Tutor review" close={close}>
      {!d ? (
        <Empty error={entry.error} loading />
      ) : (
        <>
          <Person name={d.full_name} email={d.subjects.join(", ")} />
          <div className="tools">
            <Badge value={d.status} />
            {words(d.submission_type)}
          </div>
          <p>{d.bio}</p>
          <dl className="fields">
            <dt>Submitted</dt>
            <dd>{date(d.created_at)}</dd>
            <dt>Hourly rate</dt>
            <dd>
              {fmt(d.hourly_rate)} {d.currency}
            </dd>
            <dt>Tutor status</dt>
            <dd>{words(d.tutor_status || "")}</dd>
          </dl>
          <details>
            <summary>Availability</summary>
            <WeeklyHours data={d.availability} />
          </details>
          <details>
            <summary>Contact and notes</summary>
            <pre>
              {JSON.stringify([d.contact_details, d.misc_details], null, 2)}
            </pre>
            {collectLinks([d.contact_details, d.misc_details]).map((url) => (
              <a key={url} href={url} target="_blank" rel="noreferrer">
                {url}
              </a>
            ))}
          </details>
          <h3>Certificates</h3>
          {!d.certificates.length && <p>No certificates submitted.</p>}
          {d.certificates.map((c) => (
            <div className="spread line" key={c.id}>
              <Certificate path={c.file_url} name={c.title} />
              <Badge value={c.status} />
            </div>
          ))}
          {!!d.rejections.length && (
            <details>
              <summary>Prior rejections</summary>
              {d.rejections.map((r) => (
                <p key={r.id}>
                  {date(r.reviewed_at)} · {words(r.submission_type)} ·{" "}
                  {r.admin_reason}
                </p>
              ))}
            </details>
          )}
          {d.status === "pending" ? (
            <>
              <label>
                Reason for rejection
                <textarea
                  value={reason}
                  onChange={(e) => set(e.target.value)}
                />
              </label>
              {d.submission_type !== "certificate_update" && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={publish ?? d.published}
                    onChange={(e) => change(e.target.checked)}
                  />
                  Publish after approval
                </label>
              )}
              <div className="tools">
                <button
                  className="action solid"
                  disabled={busy}
                  onClick={() => decide("approved")}
                >
                  Approve
                </button>
                <Confirm
                  label="Reject"
                  question={"Reject this submission? " + reason}
                  disabled={busy || !reason.trim()}
                  act={() => decide("rejected")}
                />
              </div>
            </>
          ) : (
            <p>{d.admin_reason}</p>
          )}
          {d.tutor_status === "confirmed" && (
            <button
              className="action"
              disabled={busy}
              onClick={() =>
                run(
                  () => setTutorPublished(d.tutor_id, !d.published),
                  d.published ? "Tutor unpublished." : "Tutor published.",
                  () => {
                    change(!d.published);
                    entry.reload();
                    refresh();
                  },
                )
              }
            >
              {d.published ? "Unpublish tutor" : "Publish tutor"}
            </button>
          )}
        </>
      )}
    </Drawer>
  );
}
const modes: Record<string, InboxFilter> = {
  Pending: "all",
  Onboarding: "onboarding",
  Reapplications: "reapply",
  Certificates: "certificates",
  History: "history",
};
export function Inbox({ scope, refresh }: Refresh & { scope: Scope }) {
  const [mode, tab] = useState("Pending"),
    [q, set] = useState(""),
    [id, open] = useState("");
  const data = useData(
    () => (scope === "Testing" ? Promise.resolve([]) : listInbox(modes[mode])),
    scope + mode,
  );
  const rows = data.data?.filter((r) =>
    matches(q, r.full_name, r.subjects.join(" ")),
  );
  return (
    <>
      <Heading
        title="Inbox"
        sub="Review tutor applications and certificate changes."
      />
      <section className="panel">
        {scope === "Testing" ? (
          <Empty text="The inbox only contains tutor reviews. Select Tutoring or All to view them." />
        ) : (
          <>
            <div className="tools filters">
              <Tabs
                label="Submission type"
                items={Object.keys(modes)}
                value={mode}
                change={tab}
              />
              <Search label="Search submissions" value={q} change={set} />
            </div>
            {!rows?.length ? (
              <Empty
                loading={!rows}
                error={data.error}
                text="No submissions in this view."
              />
            ) : (
              <Grid
                columns={[
                  "Tutor",
                  "Request",
                  "Status",
                  mode === "History" ? "Reviewed" : "Received",
                  "",
                ]}
              >
                {rows.map((r) => (
                  <RecordRow
                    key={r.id}
                    open={() => open(r.id)}
                    cells={[
                      <Person
                        name={r.full_name}
                        email={r.subjects.join(", ")}
                      />,
                      words(r.submission_type),
                      <Badge value={r.status} />,
                      date(r.reviewed_at || r.created_at),
                      <CaretRightIcon weight="bold" />,
                    ]}
                  />
                ))}
              </Grid>
            )}
          </>
        )}
      </section>
      {id && (
        <Review
          id={id}
          close={() => open("")}
          refresh={() => {
            data.reload();
            refresh();
          }}
        />
      )}
    </>
  );
}

function WeeklyHours({ data }: { data: Record<string, unknown> }) {
  const week = readWeekly(data);
  if (!week && data && Object.keys(data).length)
    return <pre>{JSON.stringify(data, null, 2)}</pre>;
  const entries = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].flatMap(
    (day) => {
      const times = week?.[day];
      if (!Array.isArray(times)) return [];
      return times
        .filter(
          (t) => typeof t?.start === "string" && typeof t.end === "string",
        )
        .map((t) => ({ day, time: t.start + " – " + t.end }));
    },
  );
  return entries.length ? (
    <dl className="fields">
      {entries.map(({ day, time }, index) => (
        <div style={{ display: "contents" }} key={index}>
          <dt>{words(day)}</dt>
          <dd>{time}</dd>
        </div>
      ))}
    </dl>
  ) : (
    <p>No weekly hours submitted.</p>
  );
}
