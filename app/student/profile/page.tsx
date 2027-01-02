"use client";
import { SaveButton } from "../../river-ui";

import { useState } from "react";
import RoleGate from "../../role-gate";
import { supabase } from "../../supabase";

export default function StudentProfilePage() {
  return (
    <RoleGate allow="student">
      {(profile) => (
        <StudentProfileEditor profileId={profile.id} initial={profile} />
      )}
    </RoleGate>
  );
}

function StudentProfileEditor({
  profileId,
  initial,
}: {
  profileId: string;
  initial: {
    full_name: string | null;
    bio: string | null;
    subjects: string[];
    avatar_url: string | null;
  };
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
        const uploaded = await supabase()
          .storage.from("avatars")
          .upload(path, file, { upsert: true });
        if (uploaded.error) throw uploaded.error;
        avatar = path;
      }
      const { error: saveError } = await supabase()
        .from("profiles")
        .update({
          full_name: name.trim(),
          bio: bio.trim(),
          subjects: subjects
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          avatar_url: avatar,
        })
        .eq("id", profileId);
      if (saveError) throw saveError;
      setNotice("Profile saved.");
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save.");
    }
    return false;
  }

  return (
    <main className="account-shell frame river-entry settings-entry">
      <p className="account-kicker">Account details</p>
      <h1>
        Student <em>profile</em>
      </h1>
      <nav aria-label="Profile sections" className="settings-links">
        <a href="#details">Account details</a>
        <a href="#bio">Bio</a>
        <a href="#avatar">Avatar</a>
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
        <label id="bio">
          Bio
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} />
        </label>
        <label id="avatar">
          Avatar
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
        <SaveButton className="btn dark" save={save}>
          Save
        </SaveButton>
      </section>
    </main>
  );
}
