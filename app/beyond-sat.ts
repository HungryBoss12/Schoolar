export type SatModuleKey = "ebrw_m1" | "ebrw_m2" | "math_m1" | "math_m2";

export type SatPreview = {
  title: string;
  modules: Record<
    SatModuleKey,
    {
      duration_seconds: number;
      question_count: number;
      missing_answers: string[];
    }
  >;
  errors: string[];
  payload: Record<string, unknown> | null;
};

const satModules: SatModuleKey[] = ["ebrw_m1", "ebrw_m2", "math_m1", "math_m2"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function optionList(question: Record<string, unknown>) {
  const source = Array.isArray(question.options)
    ? question.options
    : Array.isArray(question.choices)
      ? question.choices
      : [];
  return source.flatMap((item) => {
    if (typeof item === "string") return [item];
    if (isRecord(item) && typeof item.text === "string") return [item.text];
    if (isRecord(item) && typeof item.label === "string") return [item.label];
    return [];
  });
}

function questionKind(question: Record<string, unknown>) {
  const kind = asString(question.kind).toLowerCase();
  if (kind === "mcq" || kind === "gap") return kind;
  if (kind === "spr" || kind === "grid-in" || kind === "grid_in" || kind === "short") return "short";
  return optionList(question).length > 0 ? "mcq" : "short";
}

function questionAnswer(question: Record<string, unknown>) {
  return asString(question.answer) || asString(question.correct_answer);
}

export function parseBeyondSat(raw: unknown): SatPreview {
  const errors: string[] = [];
  const emptyModules = {
    ebrw_m1: { duration_seconds: 0, question_count: 0, missing_answers: [] as string[] },
    ebrw_m2: { duration_seconds: 0, question_count: 0, missing_answers: [] as string[] },
    math_m1: { duration_seconds: 0, question_count: 0, missing_answers: [] as string[] },
    math_m2: { duration_seconds: 0, question_count: 0, missing_answers: [] as string[] },
  };
  if (!isRecord(raw)) {
    return { title: "", modules: emptyModules, errors: ["JSON must be an object."], payload: null };
  }
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (!title) errors.push("title is required.");
  if (!isRecord(raw.modules)) {
    return { title, modules: emptyModules, errors: [...errors, "modules object is required."], payload: null };
  }
  for (const key of Object.keys(raw.modules)) {
    if (!satModules.some((item) => item === key)) errors.push(`Unknown module ${key}.`);
  }

  const modulesPayload: Record<string, unknown> = {};
  for (const key of satModules) {
    const moduleRow = raw.modules[key];
    if (!isRecord(moduleRow)) {
      errors.push(`Missing module ${key}.`);
      continue;
    }
    const duration =
      typeof moduleRow.duration_seconds === "number" && moduleRow.duration_seconds > 0
        ? moduleRow.duration_seconds
        : 0;
    if (!duration) errors.push(`${key} needs duration_seconds.`);
    const questions = Array.isArray(moduleRow.questions) ? moduleRow.questions : [];
    if (questions.length === 0) errors.push(`${key} needs questions.`);
    const seen = new Set<string>();
    const missing: string[] = [];
    const payloadQuestions = [];
    const answerKey: Record<string, string> = {};
    for (const question of questions) {
      if (!isRecord(question) || typeof question.id !== "string" || typeof question.prompt !== "string") {
        errors.push(`${key} has a question without id and prompt.`);
        continue;
      }
      if (seen.has(question.id)) errors.push(`${key} has duplicate id ${question.id}.`);
      seen.add(question.id);
      const answer = questionAnswer(question);
      if (!answer) missing.push(question.id);
      else answerKey[question.id] = answer;
      const mapped: Record<string, unknown> = {
        id: question.id,
        prompt: question.prompt,
        kind: questionKind(question),
        options: optionList(question),
      };
      if (typeof question.explanation === "string" && question.explanation.trim()) {
        mapped.explanation = question.explanation.trim();
      }
      payloadQuestions.push(mapped);
    }
    emptyModules[key] = {
      duration_seconds: duration,
      question_count: payloadQuestions.length,
      missing_answers: missing,
    };
    if (missing.length) errors.push(`${key} is missing answers: ${missing.join(", ")}.`);
    const passages = Array.isArray(moduleRow.passages)
      ? moduleRow.passages.filter(isRecord).map((passage, index) => ({
          id: typeof passage.id === "string" ? passage.id : `p${index + 1}`,
          title: typeof passage.title === "string" ? passage.title : "Passage",
          text: asString(passage.text) || asString(passage.stimulus),
        }))
      : [];
    modulesPayload[key] = {
      duration_seconds: duration,
      payload: { passages, questions: payloadQuestions },
      answer_key: answerKey,
    };
  }

  return {
    title,
    modules: emptyModules,
    errors,
    payload:
      errors.length === 0
        ? { title, description: typeof raw.description === "string" ? raw.description : "", details: {}, modules: modulesPayload }
        : null,
  };
}
