"use client";
import { SaveButton } from "../../../river-ui";
import { useDirection } from "../../../river-ui";

import { useEffect, useState } from "react";

import type { Profile } from "../../../profile";
import {
  adminErrorMessage,
  emptyIeltsDraft,
  emptyQuestion,
  loadAdminTest,
  publishTest,
  saveIeltsTest,
  uploadTestMedia,
  type IeltsDraft,
  type IeltsQuestionDraft,
} from "../../../admin-testing";

const steps = ["details", "listening", "reading", "writing", "code"] as const;

export default function IeltsBuilder({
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
  const [testId, setTestId] = useState(testIdParam);
  const [step, setStep] = useState<(typeof steps)[number]>("details");
  const direction = useDirection(steps.indexOf(step));
  const [draft, setDraft] = useState<IeltsDraft>(emptyIeltsDraft());
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!testIdParam) return;
    void loadAdminTest(testIdParam)
      .then(({ test, sections, keys }) => {
        if (!test) return;
        const next = emptyIeltsDraft();
        next.title = test.title ?? "";
        next.description = test.description ?? "";
        for (const section of sections) {
          const key =
            keys.find((row) => row.section_id === section.id)?.answer_key ?? {};
          const payload = section.payload ?? {};
          if (section.section_key === "listening") {
            next.listeningMinutes = Math.round(
              (section.duration_seconds ?? 1800) / 60,
            );
            next.audioPath =
              typeof payload.audio_url === "string" ? payload.audio_url : "";
            next.listening = questionsFromPayload(payload.questions, key);
          }
          if (section.section_key === "reading") {
            next.readingMinutes = Math.round(
              (section.duration_seconds ?? 3600) / 60,
            );
            const passage = Array.isArray(payload.passages)
              ? payload.passages[0]
              : null;
            next.passageTitle = passage?.title ?? "";
            next.passageText = passage?.text ?? "";
            next.reading = questionsFromPayload(payload.questions, key);
          }
          if (section.section_key === "writing") {
            next.writingMinutes = Math.round(
              (section.duration_seconds ?? 3600) / 60,
            );
            const tasks = Array.isArray(payload.tasks) ? payload.tasks : [];
            next.task1 = tasks[0]?.prompt ?? "";
            next.task2 = tasks[1]?.prompt ?? "";
            next.task1Image = tasks[0]?.image_url ?? "";
            next.task2Image = tasks[1]?.image_url ?? "";
          }
        }
        setDraft(next);
        setCode(test.test_code ?? "");
      })
      .catch((cause: unknown) => setError(adminErrorMessage(cause)));
  }, [testIdParam]);

  async function save() {
    setError("");
    try {
      const id = await saveIeltsTest(testId || null, draft);
      setTestId(id);
      if (onSaved) onSaved("Draft saved.");
      else setNotice("Draft saved.");
      return id;
    } catch (cause) {
      setError(adminErrorMessage(cause));
      return "";
    }
  }

  async function publish() {
    const id = testId || (await save());
    if (!id) return;
    try {
      const published = await publishTest(id);
      setCode(published.test_code);
      if (onSaved) onSaved("Test published.");
      else setNotice("Test published.");
      setStep("code");
    } catch (cause) {
      setError(adminErrorMessage(cause));
    }
  }

  async function upload(
    folder: string,
    file: File | null,
    field: "audioPath" | "task1Image" | "task2Image",
  ) {
    if (!file) return;
    try {
      const id = testId || (await save());
      if (!id) return;
      const path = await uploadTestMedia(id, folder, file);
      onSaved?.("File uploaded.");
      setDraft((current) => ({ ...current, [field]: path }));
    } catch (cause) {
      setError(adminErrorMessage(cause));
    }
  }

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Admin</p>
      <h1>
        IELTS <em>builder</em>
      </h1>
      <ol className="admin-stepper">
        {steps.map((item) => (
          <li key={item} aria-current={item === step ? "step" : undefined}>
            {item}
          </li>
        ))}
      </ol>
      {error && <p role="alert">{error}</p>}
      {notice && (
        <p className={notice.includes("saved.") ? "sr-only" : ""} role="status">
          {notice}
        </p>
      )}
      <section
        key={steps.indexOf(step)}
        data-direction={direction}
        className="account-card"
      >
        {step === "details" && (
          <>
            <label>
              Title
              <input
                value={draft.title}
                onChange={(event) =>
                  setDraft({ ...draft, title: event.target.value })
                }
              />
            </label>
            <label>
              Description
              <textarea
                value={draft.description}
                onChange={(event) =>
                  setDraft({ ...draft, description: event.target.value })
                }
              />
            </label>
          </>
        )}
        {step === "listening" && (
          <>
            <label>
              Minutes
              <input
                type="number"
                value={draft.listeningMinutes}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    listeningMinutes: Number(event.target.value),
                  })
                }
              />
            </label>
            <label>
              Audio
              <input
                type="file"
                accept="audio/*"
                onChange={(event) =>
                  void upload(
                    "listening",
                    event.target.files?.[0] ?? null,
                    "audioPath",
                  )
                }
              />
            </label>
            {draft.audioPath && <p>{draft.audioPath}</p>}
            <QuestionEditor
              rows={draft.listening}
              onChange={(listening) => setDraft({ ...draft, listening })}
            />
          </>
        )}
        {step === "reading" && (
          <>
            <label>
              Minutes
              <input
                type="number"
                value={draft.readingMinutes}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    readingMinutes: Number(event.target.value),
                  })
                }
              />
            </label>
            <label>
              Passage title
              <input
                value={draft.passageTitle}
                onChange={(event) =>
                  setDraft({ ...draft, passageTitle: event.target.value })
                }
              />
            </label>
            <label>
              Passage
              <textarea
                value={draft.passageText}
                onChange={(event) =>
                  setDraft({ ...draft, passageText: event.target.value })
                }
              />
            </label>
            <QuestionEditor
              rows={draft.reading}
              onChange={(reading) => setDraft({ ...draft, reading })}
            />
          </>
        )}
        {step === "writing" && (
          <>
            <label>
              Minutes
              <input
                type="number"
                value={draft.writingMinutes}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    writingMinutes: Number(event.target.value),
                  })
                }
              />
            </label>
            <label>
              Task 1
              <textarea
                value={draft.task1}
                onChange={(event) =>
                  setDraft({ ...draft, task1: event.target.value })
                }
              />
            </label>
            <label>
              Task 1 image
              <input
                type="file"
                accept="image/*"
                onChange={(event) =>
                  void upload(
                    "writing",
                    event.target.files?.[0] ?? null,
                    "task1Image",
                  )
                }
              />
            </label>
            <label>
              Task 2
              <textarea
                value={draft.task2}
                onChange={(event) =>
                  setDraft({ ...draft, task2: event.target.value })
                }
              />
            </label>
            <label>
              Task 2 image
              <input
                type="file"
                accept="image/*"
                onChange={(event) =>
                  void upload(
                    "writing",
                    event.target.files?.[0] ?? null,
                    "task2Image",
                  )
                }
              />
            </label>
          </>
        )}
        {step === "code" && (
          <p>Test code: {code || "Publish to generate a code."}</p>
        )}
        <div className="admin-actions">
          <SaveButton className="btn" save={async () => Boolean(await save())}>
            Save draft
          </SaveButton>
          {step !== "details" && (
            <button
              type="button"
              className="btn"
              onClick={() =>
                setStep(steps[Math.max(0, steps.indexOf(step) - 1)])
              }
            >
              Back
            </button>
          )}
          {step !== "code" ? (
            <button
              type="button"
              className="btn dark"
              onClick={() =>
                setStep(
                  steps[Math.min(steps.length - 1, steps.indexOf(step) + 1)],
                )
              }
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              className="btn dark"
              onClick={() => void publish()}
            >
              Publish
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

function questionsFromPayload(
  questions: unknown,
  key: Record<string, unknown>,
): IeltsQuestionDraft[] {
  if (!Array.isArray(questions) || questions.length === 0)
    return [emptyQuestion()];
  return questions.map((item) => {
    const row =
      item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const id = typeof row.id === "string" ? row.id : "";
    return {
      id,
      prompt: typeof row.prompt === "string" ? row.prompt : "",
      kind: row.kind === "mcq" || row.kind === "gap" ? row.kind : "short",
      options: Array.isArray(row.options)
        ? row.options.filter((value) => typeof value === "string").join(", ")
        : "",
      answer: typeof key[id] === "string" ? key[id] : "",
    };
  });
}

function QuestionEditor({
  rows,
  onChange,
}: {
  rows: IeltsQuestionDraft[];
  onChange: (rows: IeltsQuestionDraft[]) => void;
}) {
  return (
    <div className="exam-stack">
      {rows.map((row, index) => (
        <div key={index} className="exam-question">
          <input
            placeholder="Question id"
            value={row.id}
            onChange={(event) =>
              onChange(
                rows.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, id: event.target.value }
                    : item,
                ),
              )
            }
          />
          <input
            placeholder="Prompt"
            value={row.prompt}
            onChange={(event) =>
              onChange(
                rows.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, prompt: event.target.value }
                    : item,
                ),
              )
            }
          />
          <input
            placeholder="Answer"
            value={row.answer}
            onChange={(event) =>
              onChange(
                rows.map((item, itemIndex) =>
                  itemIndex === index
                    ? { ...item, answer: event.target.value }
                    : item,
                ),
              )
            }
          />
        </div>
      ))}
      <button
        type="button"
        className="btn"
        onClick={() => onChange([...rows, emptyQuestion()])}
      >
        Add question
      </button>
    </div>
  );
}
