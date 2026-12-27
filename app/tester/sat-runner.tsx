"use client";
import { useDirection } from "../river-ui";

import { useState } from "react";
import type { Question, SanitizedSection, SectionAnswers } from "../testing";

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
      <input
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export default function SatRunner({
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
  const questions = section.payload.questions;
  const [index, setIndex] = useState(0);
  const direction = useDirection(index);
  const current = questions[index];

  function setResponse(id: string, value: string) {
    onChange({ ...answers, responses: { ...answers.responses, [id]: value } });
  }

  function toggleFlag(id: string) {
    onChange({
      ...answers,
      flags: { ...answers.flags, [id]: !answers.flags[id] },
    });
  }

  if (questions.length === 0)
    return <p>No questions are available in this module yet.</p>;
  if (!current) return <p>Choose a question from the navigator.</p>;

  return (
    <div className="sat-layout">
      <div key={index} data-direction={direction} className="exam-stack">
        <p className="exam-count">
          Question {index + 1} of {questions.length}
        </p>
        <QuestionField
          question={current}
          value={answers.responses[current.id] ?? ""}
          disabled={disabled}
          onChange={(value) => setResponse(current.id, value)}
        />
        <div className="exam-actions">
          <button
            type="button"
            className="btn"
            disabled={disabled || index === 0}
            onClick={() => setIndex((value) => Math.max(0, value - 1))}
          >
            Previous
          </button>
          <button
            type="button"
            className="btn"
            disabled={disabled}
            onClick={() => toggleFlag(current.id)}
          >
            {answers.flags[current.id] ? "Unflag" : "Flag for review"}
          </button>
          <button
            type="button"
            className="btn dark"
            disabled={disabled || index === questions.length - 1}
            onClick={() =>
              setIndex((value) => Math.min(questions.length - 1, value + 1))
            }
          >
            Next
          </button>
        </div>
      </div>
      <nav className="sat-nav" aria-label="Question navigator">
        {questions.map((question, questionIndex) => {
          const answered = Boolean(answers.responses[question.id]);
          const flagged = Boolean(answers.flags[question.id]);
          return (
            <button
              key={question.id}
              type="button"
              className={
                "sat-nav-item" +
                (questionIndex === index ? " current" : "") +
                (answered ? " answered" : "") +
                (flagged ? " flagged" : "")
              }
              onClick={() => setIndex(questionIndex)}
            >
              {questionIndex + 1}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
