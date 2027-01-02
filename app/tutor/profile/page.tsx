"use client";
import { ConfirmAction, groupNumber } from "../../river-ui";
import { SaveButton } from "../../river-ui";

import { useEffect, useState } from "react";
import RoleGate from "../../role-gate";
import { supabase } from "../../supabase";

type Certificate = {
  id: string;
  title: string;
  file_url: string;
  status: string;
};

export default function TutorProfilePage() {
  return (
    <RoleGate allow="tutor">
      {(profile) => (
        <TutorProfileEditor tutorId={profile.id} initial={profile} />
      )}
    </RoleGate>
  );
}

function TutorProfileEditor({
  tutorId,
  initial,
}: {
  tutorId: string;
  initial: {
    full_name: string | null;
    bio: string | null;
    subjects: string[];
    avatar_url: string | null;
    contact_details: Record<string, unknown>;
  };
}) {
  const [name, setName] = useState(initial.full_name ?? "");
  const [bio, setBio] = useState(initial.bio ?? "");
  const [subjects, setSubjects] = useState(initial.subjects.join(", "));
  const [contact, setContact] = useState(
    String(initial.contact_details.text ?? ""),
  );
  const [rate, setRate] = useState("");
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function loadCerts() {
    const { data, error: loadError } = await supabase()
      .from("tutor_certificates")
      .select("id, title, file_url, status")
      .eq("tutor_id", tutorId);
    if (loadError) throw loadError;
    setCerts((data ?? []) as Certificate[]);
  }

  useEffect(() => {
    void (async () => {
      const tutor = await supabase()
        .from("tutor_profiles")
        .select("hourly_rate, teaching_subjects")
        .eq("user_id", tutorId)
        .maybeSingle();
      if (tutor.data?.hourly_rate != null)
        setRate(String(tutor.data.hourly_rate));
      if (tutor.data?.teaching_subjects?.length)
        setSubjects(tutor.data.teaching_subjects.join(", "));
      await loadCerts();
    })().catch((cause) =>
      setError(
        cause instanceof Error ? cause.message : "Could not load profile.",
      ),
    );
  }, [tutorId]);

  async function save() {
    try {
      const subjectList = subjects
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
      const profileSave = await supabase()
        .from("profiles")
        .update({
          full_name: name.trim(),
          bio: bio.trim(),
          subjects: subjectList,
          contact_details: { text: contact.trim() },
        })
        .eq("id", tutorId);
      if (profileSave.error) throw profileSave.error;
      const tutorSave = await supabase()
        .from("tutor_profiles")
        .update({
          teaching_subjects: subjectList,
          hourly_rate: Number(rate.replaceAll(" ", "")),
        })
        .eq("user_id", tutorId);
      if (tutorSave.error) throw tutorSave.error;
      setNotice("Profile saved.");
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save.");
    }
    return false;
  }

  async function addCertificate() {
    if (!title.trim() || !file) return;
    const path = `${tutorId}/${Date.now()}-${file.name.replaceAll(" ", "-")}`;
    const uploaded = await supabase()
      .storage.from("tutor-certificates")
      .upload(path, file, { upsert: true });
    if (uploaded.error) {
      setError(uploaded.error.message);
      return;
    }
    const inserted = await supabase().from("tutor_certificates").insert({
      tutor_id: tutorId,
      title: title.trim(),
      file_url: path,
      status: "pending",
    });
    if (inserted.error) setError(inserted.error.message);
    else {
      setTitle("");
      setFile(null);
      await loadCerts();
    }
  }

  const [editing, edit] = useState("");
  const [draft, rename] = useState("");
  async function editCertificate(cert: Certificate) {
    const next = draft.trim();
    if (!next) return;
    const { error: updateError } = await supabase()
      .from("tutor_certificates")
      .update({ title: next })
      .eq("id", cert.id);
    if (updateError) setError(updateError.message);
    else {
      edit("");
      await loadCerts();
    }
  }

  async function removeCertificate(cert: Certificate) {
    const { error: deleteError, data } = await supabase()
      .from("tutor_certificates")
      .delete()
      .eq("id", cert.id)
      .select("id");
    if (deleteError) setError(deleteError.message);
    else if (!data?.length) setError("Could not remove that certificate.");
    else {
      await loadCerts();
      setNotice("Certificate removed.");
    }
  }

  return (
    <main className="account-shell frame river-entry settings-entry">
      <p className="account-kicker">Account details</p>
      <h1>
        Tutor <em>profile</em>
      </h1>
      <nav aria-label="Profile sections" className="settings-links">
        <a href="#details">Account details</a>
        <a href="#rate">Hourly rate</a>
        <a href="#certificates">Certificates</a>
      </nav>
      <section
        id="details"
        tabIndex={-1}
        className="account-card"
        onInput={() => setError("")}
      >
        {error && <p role="alert">{error}</p>}
        {notice && (
          <p
            className={notice.includes("saved.") ? "sr-only" : ""}
            role="status"
          >
            {notice}
          </p>
        )}
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Subjects
          <input
            value={subjects}
            onChange={(e) => setSubjects(e.target.value)}
          />
        </label>
        <label>
          Bio
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} />
        </label>
        <label id="rate">
          Hourly rate
          <input
            value={groupNumber(rate)}
            onChange={(e) => setRate(e.target.value.replace(/[\s,-]/g, ""))}
          />
        </label>
        <label>
          Contact details
          <textarea
            value={contact}
            onChange={(e) => setContact(e.target.value)}
          />
        </label>
        <SaveButton className="btn dark" save={save}>
          Save
        </SaveButton>
      </section>
      <section
        id="certificates"
        tabIndex={-1}
        className="account-card"
        onInput={() => setError("")}
      >
        <h2>Certificates</h2>
        {certs.map((cert) =>
          editing === cert.id ? (
            <form
              key={cert.id}
              data-direction="forward"
              onSubmit={(e) => {
                e.preventDefault();
                void editCertificate(cert);
              }}
            >
              <label>
                Certificate title
                <input
                  required
                  value={draft}
                  onChange={(e) => rename(e.target.value)}
                />
              </label>
              <div className="admin-actions">
                <button type="button" className="btn" onClick={() => edit("")}>
                  Cancel
                </button>
                <button className="btn dark" disabled={!draft.trim()}>
                  Save title
                </button>
              </div>
            </form>
          ) : (
            <div className="certificate-row" key={cert.id}>
              {cert.title} · {cert.status}{" "}
              <button
                type="button"
                onClick={() => {
                  rename(cert.title);
                  edit(cert.id);
                }}
              >
                Edit
              </button>{" "}
              <ConfirmAction
                label="Remove"
                question={"Remove " + cert.title + "?"}
                confirm={() => removeCertificate(cert)}
              />
            </div>
          ),
        )}
        <label>
          Title
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <input
          aria-label="Certificate file"
          type="file"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <button
          type="button"
          className="btn dark"
          onClick={() => void addCertificate()}
        >
          Add
        </button>
      </section>
    </main>
  );
}
