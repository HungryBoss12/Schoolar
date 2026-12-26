"use client";

import { useEffect, useState } from "react";
import {
  signedTestMedia,
  wordCount,
  type Question,
  type SanitizedSection,
  type SectionAnswers,
} from "../testing";

function QuestionField({
  question,
  value,
  disabled,
  onChange,
}: {
  question: Question;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  if (question.kind === "mcq" && question.options.length > 0) {
    return (
      <fieldset className="exam-question" disabled={disabled}>
        <legend>{question.prompt}</legend>
        {question.options.map((option) => (
          <label key={option} className="exam-choice">
            <input
              type="radio"
              name={question.id}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {option}
          </label>
        ))}
      </fieldset>
    );
  }
  return (
    <label className="exam-question">
      {question.prompt}
      <input value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function useSignedMedia(path: string | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void signedTestMedia(path)
      .then((next) => {
        if (!cancelled) setUrl(next);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [path]);
  return url;
}

export default function IeltsRunner({
  section,
  answers,
  disabled,
  onChange,
}: {
  section: SanitizedSection;
  answers: SectionAnswers;
  disabled: boolean;
  onChange: (next: SectionAnswers) => void;
}) {
  const payload = section.payload;
  const audioUrl = useSignedMedia(payload.audio_url);

  function setResponse(id: string, value: string) {
    onChange({ ...answers, responses: { ...answers.responses, [id]: value } });
  }

  if (section.section_key === "listening") {
    return (
      <div className="exam-stack">
        {audioUrl ? (
          <audio className="exam-audio" controls src={audioUrl} />
        ) : (
          <p>No listening audio is attached to this section.</p>
        )}
        {payload.questions.length === 0 ? (
          <p>No listening questions are available yet.</p>
        ) : (
          payload.questions.map((question) => (
            <QuestionField
              key={question.id}
              question={question}
              value={answers.responses[question.id] ?? ""}
              disabled={disabled}
              onChange={(value) => setResponse(question.id, value)}
            />
          ))
        )}
      </div>
    );
  }

  if (section.section_key === "reading") {
    return (
      <div className="exam-split">
        <div className="exam-passage">
          {payload.passages.length === 0 ? (
            <p>No reading passage is available yet.</p>
          ) : (
            payload.passages.map((passage) => (
              <article key={passage.id}>
                <h2>{passage.title}</h2>
                <p>{passage.text}</p>
              </article>
            ))
          )}
        </div>
        <div className="exam-stack">
          {payload.questions.length === 0 ? (
            <p>No reading questions are available yet.</p>
          ) : (
            payload.questions.map((question) => (
              <QuestionField
                key={question.id}
                question={question}
                value={answers.responses[question.id] ?? ""}
                disabled={disabled}
                onChange={(value) => setResponse(question.id, value)}
              />
            ))
          )}
        </div>
      </div>
    );
  }

  const tasks =
    payload.tasks.length > 0
      ? payload.tasks
      : [
          {
            id: "task1",
            title: "Task 1",
            prompt: "Write your Task 1 response.",
            min_words: 150,
            image_url: null,
          },
          {
            id: "task2",
            title: "Task 2",
            prompt: "Write your Task 2 response.",
            min_words: 250,
            image_url: null,
          },
        ];

  return (
    <div className="exam-stack">
      {tasks.map((task) => (
        <WritingTaskEditor
          key={task.id}
          task={task}
          text={answers.responses[task.id] ?? ""}
          disabled={disabled}
          onChange={(value) => setResponse(task.id, value)}
        />
      ))}
    </div>
  );
}

function WritingTaskEditor({
  task,
  text,
  disabled,
  onChange,
}: {
  task: { id: string; title: string; prompt: string; min_words: number; image_url: string | null };
  text: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const imageUrl = useSignedMedia(task.image_url);
  const count = wordCount(text);
  return (
    <label className="exam-question">
      <strong>{task.title}</strong>
      <span>{task.prompt}</span>
      {imageUrl && <img className="exam-audio" src={imageUrl} alt="" />}
      <textarea
        rows={10}
        value={text}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      <span className="exam-count">
        {count} words{task.min_words ? ` · ${task.min_words} minimum` : ""}
      </span>
    </label>
  );
}
