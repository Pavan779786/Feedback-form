import "server-only";
import { Prisma, type QuestionType } from "@prisma/client";
import { prisma } from "./prisma";
import { parseLogic } from "./logic";
import { matchesForm } from "./audience";
import type { FormDTO, FormListItem, FormStats, QuestionDTO } from "./types";
import type { QuestionTypeKey } from "./constants";

export const formInclude = {
  questions: { include: { options: { orderBy: { order: "asc" } } }, orderBy: { order: "asc" } },
  formBatches: { include: { batch: { select: { id: true, name: true } } } },
  formCourses: { include: { course: { select: { id: true, name: true, code: true } } } },
  createdBy: { select: { name: true } },
  _count: { select: { submissions: true } },
} satisfies Prisma.FeedbackFormInclude;

export type FormWithRelations = Prisma.FeedbackFormGetPayload<{ include: typeof formInclude }>;

export function toQuestionDTO(q: FormWithRelations["questions"][number]): QuestionDTO {
  return {
    id: q.id,
    type: q.type as QuestionTypeKey,
    title: q.title,
    description: q.description,
    required: q.required,
    order: q.order,
    maxRating: q.maxRating,
    scaleMin: q.scaleMin,
    scaleMax: q.scaleMax,
    minLabel: q.minLabel,
    maxLabel: q.maxLabel,
    logic: parseLogic(q.logic),
    options: q.options.map((o) => ({ id: o.id, label: o.label, order: o.order })),
  };
}

export function toFormDTO(f: FormWithRelations): FormDTO {
  return {
    id: f.id,
    title: f.title,
    description: f.description,
    status: f.status,
    targetType: f.targetType,
    isAnonymous: f.isAnonymous,
    theme: f.theme,
    estimatedMinutes: f.estimatedMinutes,
    startAt: f.startAt ? f.startAt.toISOString() : null,
    deadline: f.deadline ? f.deadline.toISOString() : null,
    publishedAt: f.publishedAt ? f.publishedAt.toISOString() : null,
    welcomeTitle: f.welcomeTitle,
    welcomeMessage: f.welcomeMessage,
    thankYouTitle: f.thankYouTitle,
    thankYouMessage: f.thankYouMessage,
    createdByName: f.createdBy?.name ?? null,
    createdAt: f.createdAt.toISOString(),
    updatedAt: f.updatedAt.toISOString(),
    batchIds: f.formBatches.map((b) => b.batchId),
    courseIds: f.formCourses.map((c) => c.courseId),
    questions: f.questions.map(toQuestionDTO),
  };
}

/** Computes real audience/participation statistics for each form from the database. */
export async function withFormStats(forms: FormWithRelations[]): Promise<FormListItem[]> {
  const [students, subs] = await Promise.all([
    prisma.student.findMany({ where: { isActive: true }, select: { id: true, isActive: true, courseId: true, batchId: true } }),
    prisma.feedbackSubmission.findMany({
      where: { formId: { in: forms.map((f) => f.id) } },
      select: { formId: true, studentId: true, status: true, averageRating: true, submittedAt: true },
    }),
  ]);

  const byForm = new Map<string, typeof subs>();
  for (const s of subs) {
    if (!byForm.has(s.formId)) byForm.set(s.formId, []);
    byForm.get(s.formId)!.push(s);
  }

  return forms.map((f) => {
    const audienceIds = new Set(students.filter((s) => matchesForm(s, f)).map((s) => s.id));
    const fSubs = (byForm.get(f.id) ?? []).filter((s) => audienceIds.has(s.studentId));
    const submitted = fSubs.filter((s) => s.status === "SUBMITTED");
    const drafts = fSubs.filter((s) => s.status === "IN_PROGRESS");
    const ratings = submitted.map((s) => s.averageRating).filter((v): v is number => v !== null);
    const stats: FormStats = {
      expected: audienceIds.size,
      submitted: submitted.length,
      drafts: drafts.length,
      participation: audienceIds.size ? Math.min(1, submitted.length / audienceIds.size) : 0,
      avgRating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 100) / 100 : null,
    };
    return { ...toFormDTO(f), stats };
  });
}

export async function getFormList(opts?: { status?: string; search?: string }): Promise<FormListItem[]> {
  const forms = await prisma.feedbackForm.findMany({
    where: {
      ...(opts?.status && opts.status !== "ALL" ? { status: opts.status as Prisma.EnumFormStatusFilter["equals"] } : {}),
      ...(opts?.search
        ? {
            OR: [
              { title: { contains: opts.search, mode: "insensitive" } },
              { description: { contains: opts.search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: formInclude,
    orderBy: [{ updatedAt: "desc" }],
  });
  return withFormStats(forms);
}

export async function getFormForBuilder(id: string) {
  const form = await prisma.feedbackForm.findUnique({ where: { id }, include: formInclude });
  if (!form) return null;
  const stats = await withFormStats([form]);
  return stats[0];
}

/** Audit-conditioned question type normalisation shared by question routes. */
export function cleanQuestionPayload(input: {
  type: string;
  required?: boolean;
  maxRating?: number | null;
  scaleMin?: number | null;
  scaleMax?: number | null;
  minLabel?: string | null;
  maxLabel?: string | null;
  options?: { id?: string; label: string }[];
}) {
  const isSection = input.type === "SECTION";
  const optionTypes = ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "DROPDOWN", "MULTIPLE_SELECT"];
  return {
    required: isSection ? false : input.required ?? true,
    maxRating: input.type === "STAR_RATING" ? input.maxRating ?? 5 : null,
    scaleMin:
      input.type === "LINEAR_SCALE" ? input.scaleMin ?? 1 : input.type === "NUMERIC_RATING" ? input.scaleMin ?? 1 : input.type === "NPS" ? 0 : null,
    scaleMax:
      input.type === "LINEAR_SCALE"
        ? input.scaleMax ?? 5
        : input.type === "NUMERIC_RATING"
          ? input.scaleMax ?? 10
          : input.type === "NPS"
            ? 10
            : null,
    minLabel: input.type === "LINEAR_SCALE" || input.type === "NPS" || input.type === "NUMERIC_RATING" ? input.minLabel ?? null : null,
    maxLabel: input.type === "LINEAR_SCALE" || input.type === "NPS" || input.type === "NUMERIC_RATING" ? input.maxLabel ?? null : null,
    options: optionTypes.includes(input.type) ? input.options ?? [] : [],
  };
}

export function questionTypeIsValid(type: string): type is QuestionType {
  return [
    "SINGLE_CHOICE",
    "MULTIPLE_CHOICE",
    "DROPDOWN",
    "MULTIPLE_SELECT",
    "STAR_RATING",
    "NUMERIC_RATING",
    "LINEAR_SCALE",
    "NPS",
    "YES_NO",
    "TEXT",
    "LONG_TEXT",
    "SECTION",
  ].includes(type);
}
