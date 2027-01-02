"use client";
import { SaveButton } from "../../river-ui";

import { useEffect, useState } from "react";
import Link from "next/link";
import RoleGate from "../../role-gate";
import { supabase } from "../../supabase";
import { listMyAttempts, type AttemptSummary } from "../../testing";

export default function TesterProfilePage() {
  return (
    <RoleGate allow="tester">
      {(profile) => (
        <TesterProfileEditor profileId={profile.id} initial={profile} />
      )}
    </RoleGate>
  );
}

function TesterProfileEditor({
  profileId,
  initial,
}: {
  profileId: string;
  initial: {
    full_name: string | null;
    bio: string | null;
    avatar_url: string | null;
  };
}) {
  const [name, setName] = useState(initial.full_name ?? "");
  const [bio, setBio] = useState(initial.bio ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);

  useEffect(() => {
    void listMyAttempts()
      .then(setAttempts)
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error ? cause.message : "Could not load results.",
        ),
      );
  }, []);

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

  const history = attempts.filter(
    (row) => row.status === "submitted" || row.status === "force_ended",
  );

  return (
    <main className="account-shell frame">
      <div className="river-entry settings-entry tester-settings">
        <p className="account-kicker">Account details</p>
        <h1>
          Tester <em>profile</em>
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
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label id="bio">
            Bio
            <textarea
              value={bio}
              onChange={(event) => setBio(event.target.value)}
            />
          </label>
          <label id="avatar">
            Avatar
            <input
              type="file"
              accept="image/*"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <SaveButton className="btn dark" save={save}>
            Save
          </SaveButton>
        </section>
      </div>
      <section className="account-card" onInput={() => setError("")}>
        <h2>Results history</h2>
        {history.length === 0 ? (
          <p>No past results yet.</p>
        ) : (
          history.map((row) => (
            <p key={row.id}>
              {row.title} · {row.total_score ?? "—"}{" "}
              <Link href={"/tester/results?id=" + row.id}>Open</Link>
            </p>
          ))
        )}
      </section>
    </main>
  );
}
