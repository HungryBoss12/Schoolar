"use client";
import { SaveButton } from "../../../river-ui";

import { useState } from "react";

import type { Profile } from "../../../profile";
import {
  adminErrorMessage,
  parseBeyondSat,
  publishTest,
  saveSatTest,
  type SatPreview,
} from "../../../admin-testing";
import sample from "../../../../samples/beyondsat-sample.json";

export default function SatImporter({
  masterId,
  onSaved,
}: {
  profile: Profile;
  masterId?: string;
  onSaved?: (text: string) => void;
}) {
  const testIdParam =
    masterId ??
    (typeof window === "undefined"
      ? ""
      : new URLSearchParams(location.search).get("id") || "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [raw, setRaw] = useState("");
  const [preview, setPreview] = useState<SatPreview | null>(null);
  const [testId, setTestId] = useState(testIdParam);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function validate(text: string) {
    try {
      const parsed = parseBeyondSat(JSON.parse(text) as unknown);
      if (title.trim()) parsed.title = title.trim();
      setPreview(parsed);
      setError(parsed.errors[0] ?? "");
    } catch {
      setPreview(null);
      setError("JSON could not be parsed.");
    }
  }

  async function save() {
    if (!preview?.payload) {
      setError("Fix the preview errors before saving.");
      return false;
    }
    try {
      const payload = {
        ...preview.payload,
        title: title.trim() || preview.title,
        description,
      };
      const id = await saveSatTest(testId || null, payload);
      setTestId(id);
      if (onSaved) onSaved("SAT draft saved.");
      else setNotice("SAT draft saved.");
      return true;
    } catch (cause) {
      setError(adminErrorMessage(cause));
    }
    return false;
  }

  async function publish() {
    if (!testId) {
      setError("Save the SAT test before publishing.");
      return;
    }
    try {
      const published = await publishTest(testId);
      setCode(published.test_code);
      if (onSaved) onSaved("Test published.");
      else setNotice("Test published.");
    } catch (cause) {
      setError(adminErrorMessage(cause));
    }
  }

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Admin</p>
      <h1>
        SAT <em>importer</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {notice && (
        <p className={notice.includes("saved.") ? "sr-only" : ""} role="status">
          {notice}
        </p>
      )}
      <section className="account-card">
        <label>
          Title
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label>
          Description
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        <label>
          Beyond SAT JSON
          <textarea
            rows={12}
            value={raw}
            onChange={(event) => setRaw(event.target.value)}
          />
        </label>
        <label>
          JSON file
          <input
            type="file"
            accept="application/json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              void file.text().then((text) => {
                setRaw(text);
                validate(text);
              });
            }}
          />
        </label>
        <div className="admin-actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              const text = JSON.stringify(sample, null, 2);
              setRaw(text);
              if (!title.trim() && typeof sample.title === "string")
                setTitle(sample.title);
              if (!description.trim() && typeof sample.description === "string")
                setDescription(sample.description);
              validate(text);
            }}
          >
            Load Beyond SAT example
          </button>
          <button type="button" className="btn" onClick={() => validate(raw)}>
            Preview
          </button>
        </div>
        {preview && (
          <div className="admin-preview">
            {Object.entries(preview.modules).map(([key, moduleRow]) => (
              <p key={key}>
                {key}: {moduleRow.question_count} questions
                {moduleRow.missing_answers.length
                  ? ` · missing ${moduleRow.missing_answers.join(", ")}`
                  : ""}
              </p>
            ))}
            {preview.errors.map((item) => (
              <p key={item} role="alert">
                {item}
              </p>
            ))}
          </div>
        )}
        <div className="admin-actions">
          <SaveButton className={onSaved ? "btn" : "btn dark"} save={save}>
            Save
          </SaveButton>
          <button
            type="button"
            className="btn dark"
            onClick={() => void publish()}
          >
            Publish
          </button>
        </div>
        {code && <p>Test code: {code}</p>}
      </section>
    </main>
  );
}
