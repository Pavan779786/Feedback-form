import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";
import { ApiError } from "./api";
import { parseLogic, type LogicRule } from "./logic";

type Db = PrismaClient | Prisma.TransactionClient;

const RATING = ["STAR_RATING", "NUMERIC_RATING", "LINEAR_SCALE", "NPS"];
const CHOICE = ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "DROPDOWN", "MULTIPLE_SELECT"];

/**
 * Validates a conditional logic rule against the questions of a form and
 * returns a cleaned JSON value (or null).
 */
export async function validateAndNormaliseLogic(
  db: Db,
  formId: string,
  questionId: string | null,
  raw: LogicRule | null | undefined | unknown,
): Promise<Prisma.InputJsonValue | null> {
  const rule = parseLogic(raw);
  if (!rule) return null;
  if (questionId && rule.questionId === questionId) throw new ApiError("A question cannot depend on itself", 422);

  const questions = await db.feedbackQuestion.findMany({
    where: { formId },
    select: { id: true, type: true, title: true, logic: true, options: { select: { label: true }, orderBy: { order: "asc" } } },
  });
  const target = questions.find((q) => q.id === rule.questionId);
  if (!target) throw new ApiError("The question selected in the display condition no longer exists", 422);
  if (target.type === "SECTION") throw new ApiError("Display conditions cannot depend on a section break", 422);

  // prevent circular dependencies
  if (questionId) {
    let cursor: string | undefined = target.id;
    const seen = new Set<string>();
    while (cursor) {
      if (cursor === questionId) throw new ApiError("This display condition would create a loop", 422);
      if (seen.has(cursor)) break;
      seen.add(cursor);
      const next: (typeof questions)[number] | undefined = questions.find((q) => q.id === cursor);
      const nextLogic = parseLogic(next?.logic);
      cursor = nextLogic?.questionId;
    }
  }

  const operator = rule.operator;
  if (operator === "answered" || operator === "not_answered") {
    return { questionId: target.id, operator } as Prisma.InputJsonValue;
  }

  if (operator === "gt" || operator === "lt") {
    if (!RATING.includes(target.type)) throw new ApiError("Greater/less than conditions only work with rating questions", 422);
    const num = Number(rule.value);
    if (!Number.isFinite(num)) throw new ApiError("Enter a numeric value for the display condition", 422);
    return { questionId: target.id, operator, value: num } as Prisma.InputJsonValue;
  }

  if (RATING.includes(target.type)) {
    const num = Number(rule.value);
    if (!Number.isFinite(num)) throw new ApiError("Enter a numeric value for the display condition", 422);
    return { questionId: target.id, operator, value: num } as Prisma.InputJsonValue;
  }

  const value = typeof rule.value === "string" ? rule.value.trim() : rule.value === undefined || rule.value === null ? "" : String(rule.value);
  if (!value) throw new ApiError("Choose a value for the display condition", 422);

  if (target.type === "YES_NO") {
    if (value !== "YES" && value !== "NO") throw new ApiError("Yes/No conditions must compare against YES or NO", 422);
    return { questionId: target.id, operator, value } as Prisma.InputJsonValue;
  }
  if (CHOICE.includes(target.type)) {
    const labels = target.options.map((o) => o.label);
    if (!labels.includes(value)) throw new ApiError("Select one of the target question's options in the display condition", 422);
    return { questionId: target.id, operator, value } as Prisma.InputJsonValue;
  }
  // text question
  return { questionId: target.id, operator, value } as Prisma.InputJsonValue;
}
