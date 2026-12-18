import { isAnswerFilled, isQuestionVisible, type AnswerValue } from "./logic";
import { normalizeRating, RATING_TYPES, type QuestionTypeKey } from "./constants";

export type RunnerOption = { id: string; label: string; order: number };

export type RunnerQuestion = {
  id: string;
  type: string;
  title: string;
  description: string | null;
  required: boolean;
  order: number;
  maxRating: number | null;
  scaleMin: number | null;
  scaleMax: number | null;
  minLabel: string | null;
  maxLabel: string | null;
  logic: unknown;
  options: RunnerOption[];
};

export type RunnerAnswer = {
  questionId: string;
  textValue?: string | null;
  numberValue?: number | null;
  optionId?: string | null;
  optionIds?: string[];
};

export function toAnswerMap(answers: RunnerAnswer[]): Record<string, AnswerValue> {
  const map: Record<string, AnswerValue> = {};
  for (const a of answers) {
    map[a.questionId] = {
      textValue: a.textValue ?? null,
      numberValue: a.numberValue ?? null,
      optionId: a.optionId ?? null,
      optionIds: a.optionIds ?? [],
    };
  }
  return map;
}

export function answerToRunner(a: AnswerValue & { questionId: string }): RunnerAnswer {
  return {
    questionId: a.questionId,
    textValue: a.textValue ?? null,
    numberValue: a.numberValue ?? null,
    optionId: a.optionId ?? null,
    optionIds: a.optionIds ?? [],
  };
}

/** Visible questions in order for a given set of answers. */
export function getVisibleQuestions(questions: RunnerQuestion[], answers: Record<string, AnswerValue>) {
  const normalized = questions.map((q) => ({ ...q, options: q.options.map((o) => ({ id: o.id, label: o.label })) }));
  return questions.filter((q) => isQuestionVisible({ id: q.id, type: q.type, options: q.options, logic: q.logic }, answers, normalized));
}

/** Returns visible questions that still need an answer. */
export function validateAll(questions: RunnerQuestion[], answers: Record<string, AnswerValue>) {
  const visible = getVisibleQuestions(questions, answers);
  const missing: { questionId: string; message: string }[] = [];
  for (const q of visible) {
    if (q.type === "SECTION") continue;
    if (!q.required) continue;
    if (!isAnswerFilled(q, answers[q.id])) {
      missing.push({ questionId: q.id, message: q.type === "STAR_RATING" || RATING_TYPES.includes(q.type as QuestionTypeKey) ? "Please select a rating" : "This question is required" });
    }
  }
  return { ok: missing.length === 0, missing };
}

export function countAnswered(questions: RunnerQuestion[], answers: Record<string, AnswerValue>) {
  const visible = getVisibleQuestions(questions, answers).filter((q) => q.type !== "SECTION");
  const answered = visible.filter((q) => isAnswerFilled(q, answers[q.id])).length;
  return { answered, total: visible.length };
}

/** Mean of normalised rating answers (0–5 scale), or null when none answered. */
export function averageFromAnswers(questions: RunnerQuestion[], answers: Record<string, AnswerValue>): number | null {
  const values: number[] = [];
  for (const q of questions) {
    if (!RATING_TYPES.includes(q.type as QuestionTypeKey)) continue;
    const v = answers[q.id]?.numberValue;
    if (typeof v === "number" && !Number.isNaN(v)) {
      values.push(normalizeRating(q.type, v, { maxRating: q.maxRating, scaleMax: q.scaleMax }));
    }
  }
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Basic client/server validation for a single answer value. Returns an error string or null. */
export function answerError(q: RunnerQuestion, a: AnswerValue | undefined): string | null {
  if (!a || !isAnswerFilled(q, a)) return q.required ? "This question is required" : null;
  const round = (n: number) => Number.isFinite(n) && Number.isInteger(n);
  if (q.type === "STAR_RATING") {
    const max = q.maxRating ?? 5;
    if (!round(a.numberValue as number) || (a.numberValue as number) < 1 || (a.numberValue as number) > max) return `Rating must be between 1 and ${max}`;
  }
  if (q.type === "NPS") {
    if (!round(a.numberValue as number) || (a.numberValue as number) < 0 || (a.numberValue as number) > 10) return "NPS score must be between 0 and 10";
  }
  if (q.type === "NUMERIC_RATING") {
    const min = 1;
    const max = q.scaleMax ?? 10;
    if (!round(a.numberValue as number) || (a.numberValue as number) < min || (a.numberValue as number) > max) return `Rating must be between ${min} and ${max}`;
  }
  if (q.type === "LINEAR_SCALE") {
    const min = q.scaleMin ?? 1;
    const max = q.scaleMax ?? 5;
    if (!round(a.numberValue as number) || (a.numberValue as number) < min || (a.numberValue as number) > max) return `Value must be between ${min} and ${max}`;
  }
  if (q.type === "YES_NO" && a.textValue !== "YES" && a.textValue !== "NO") return "Please choose Yes or No";
  if ((q.type === "SINGLE_CHOICE" || q.type === "DROPDOWN") && !q.options.some((o) => o.id === a.optionId)) return "Please choose an option";
  if ((q.type === "MULTIPLE_CHOICE" || q.type === "MULTIPLE_SELECT") && !(a.optionIds ?? []).some((id) => q.options.some((o) => o.id === id))) return "Please choose at least one option";
  if ((q.type === "TEXT" || q.type === "LONG_TEXT") && (a.textValue ?? "").trim().length === 0) return "This question is required";
  return null;
}
