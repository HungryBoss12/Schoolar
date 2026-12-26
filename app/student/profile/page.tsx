"use client";

import { useState } from "react";
import RoleGate from "../../role-gate";
import WorkspaceNav from "../../workspace-nav";
import { supabase } from "../../supabase";

export default function StudentProfilePage() {
  return (
    <RoleGate allow="student">
      {(profile) => <StudentProfileEditor profileId={profile.id} initial={profile} />}
    </RoleGate>
  );
}

function StudentProfileEditor({
  profileId,
  initial,
}: {
  profileId: string;
  initial: { full_name: string | null; bio: string | null; subjects: string[]; avatar_url: string | null };
}) {
  const [name, setName] = useState(initial.full_name ?? "");
  const [bio, setBio] = useState(initial.bio ?? "");
  const [subjects, setSubjects] = useState(initial.subjects.join(", "));
  const [file, setFile] = useState<File | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function save() {
    setError("");
    try {
      let avatar = initial.avatar_url;
      if (file) {
        const path = `${profileId}/${Date.now()}-${file.name.replaceAll(" ", "-")}`;
        const uploaded = await supabase().storage.from("avatars").upload(path, file, { upsert: true });
        if (uploaded.error) throw uploaded.error;
        avatar = path;
      }
      const { error: saveError } = await supabase()
        .from("profiles")
        .update({
          full_name: name.trim(),
          bio: bio.trim(),
          subjects: subjects.split(",").map((item) => item.trim()).filter(Boolean),
          avatar_url: avatar,
        })
        .eq("id", profileId);
      if (saveError) throw saveError;
      setNotice("Profile saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save.");
    }
  }

  return (
    <main className="account-shell frame">
      <WorkspaceNav role="student" />
      <h1>
        Student <em>profile</em>
      </h1>
      <section className="account-card">
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Subjects
          <input value={subjects} onChange={(e) => setSubjects(e.target.value)} />
        </label>
        <label>
          Bio
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} />
        </label>
        <label>
          Avatar
          <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <button type="button" className="btn dark" onClick={() => void save()}>
          Save
        </button>
      </section>
    </main>
  );
}
