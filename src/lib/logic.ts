export type LogicOperator = "equals" | "not_equals" | "includes" | "gt" | "lt" | "answered" | "not_answered";

export type LogicRule = {
  questionId: string;
  operator: LogicOperator;
  value?: string | number | boolean;
};

export type AnswerValue = {
  textValue?: string | null;
  numberValue?: number | null;
  optionId?: string | null;
  optionIds?: string[];
};

export type LogicQuestion = {
  id: string;
  type: string;
  options?: { id: string; label: string }[];
  logic?: unknown;
};

export function parseLogic(logic: unknown): LogicRule | null {
  if (!logic || typeof logic !== "object") return null;
  const l = logic as Record<string, unknown>;
  if (typeof l.questionId !== "string" || typeof l.operator !== "string") return null;
  return {
    questionId: l.questionId,
    operator: l.operator as LogicOperator,
    value: l.value as string | number | boolean | undefined,
  };
}

export function isAnswerFilled(q: { type: string }, a: AnswerValue | undefined | null): boolean {
  if (!a) return false;
  switch (q.type) {
    case "SINGLE_CHOICE":
    case "DROPDOWN":
      return !!a.optionId;
    case "MULTIPLE_CHOICE":
    case "MULTIPLE_SELECT":
      return Array.isArray(a.optionIds) && a.optionIds.length > 0;
    case "YES_NO":
      return a.textValue === "YES" || a.textValue === "NO";
    case "TEXT":
    case "LONG_TEXT":
      return !!a.textValue && a.textValue.trim().length > 0;
    case "STAR_RATING":
    case "NUMERIC_RATING":
    case "LINEAR_SCALE":
    case "NPS":
      return typeof a.numberValue === "number" && !Number.isNaN(a.numberValue);
    default:
      return false;
  }
}

function answerText(q: LogicQuestion | undefined, a: AnswerValue | undefined | null): string {
  if (!a) return "";
  if (q?.type === "SINGLE_CHOICE" || q?.type === "DROPDOWN") {
    return q.options?.find((o) => o.id === a.optionId)?.label ?? "";
  }
  if (q?.type === "MULTIPLE_CHOICE" || q?.type === "MULTIPLE_SELECT") {
    const labels = (a.optionIds ?? []).map((id) => q.options?.find((o) => o.id === id)?.label ?? "");
    return labels.join("||");
  }
  return a.textValue ?? "";
}

export function evaluateLogic(
  rule: LogicRule,
  targetQuestion: LogicQuestion | undefined,
  targetAnswer: AnswerValue | undefined | null,
): boolean {
  const filled = isAnswerFilled(targetQuestion ?? { type: "TEXT" }, targetAnswer);
  if (rule.operator === "answered") return filled;
  if (rule.operator === "not_answered") return !filled;
  if (!targetQuestion) return true;

  if (rule.operator === "gt" || rule.operator === "lt") {
    const num = targetAnswer?.numberValue;
    if (num === null || num === undefined) return false;
    const cmp = Number(rule.value);
    return rule.operator === "gt" ? num > cmp : num < cmp;
  }

  const expected = String(rule.value ?? "").toLowerCase();
  const isNumericType = ["STAR_RATING", "NUMERIC_RATING", "LINEAR_SCALE", "NPS"].includes(targetQuestion.type);

  if (rule.operator === "includes") {
    if (isNumericType) return false;
    const text = answerText(targetQuestion, targetAnswer).toLowerCase();
    return text.split("||").some((t) => t === expected) || text.includes(expected);
  }

  if (isNumericType) {
    const equal = String(targetAnswer?.numberValue ?? "") === String(rule.value ?? "");
    return rule.operator === "equals" ? equal : !equal;
  }

  const text = answerText(targetQuestion, targetAnswer).toLowerCase();
  const equal = filled && text === expected;
  return rule.operator === "equals" ? equal : !equal;
}

/** A question is visible when it has no logic rule, or its rule evaluates to true. */
export function isQuestionVisible(question: LogicQuestion, answersByQuestion: Record<string, AnswerValue | undefined>, questions?: LogicQuestion[]): boolean {
  const rule = parseLogic(question.logic);
  if (!rule) return true;
  const target = questions?.find((q) => q.id === rule.questionId) ?? { id: rule.questionId, type: "TEXT" };
  return evaluateLogic(rule, target, answersByQuestion[rule.questionId]);
}
