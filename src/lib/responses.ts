import "server-only";
import { prisma } from "./prisma";
import type { Prisma } from "@prisma/client";
import type { ResponseDetail, ResponseRow } from "./types";

type AnswerWithQ = {
  textValue: string | null;
  numberValue: number | null;
  optionId: string | null;
  optionIds: string[];
  question: {
    id: string;
    title: string;
    type: string;
    order: number;
    maxRating: number | null;
    scaleMin: number | null;
    scaleMax: number | null;
    options: { id: string; label: string }[];
  };
};

export function formatAnswerText(q: AnswerWithQ["question"], a: Pick<AnswerWithQ, "textValue" | "numberValue" | "optionId" | "optionIds">): string {
  const label = (id: string | null) => q.options.find((o) => o.id === id)?.label;
  switch (q.type) {
    case "SINGLE_CHOICE":
    case "DROPDOWN":
      return label(a.optionId) ?? "";
    case "MULTIPLE_CHOICE":
    case "MULTIPLE_SELECT":
      return (a.optionIds ?? []).map((id) => label(id)).filter(Boolean).join(", ");
    case "YES_NO":
      return a.textValue === "YES" ? "Yes" : a.textValue === "NO" ? "No" : "";
    case "STAR_RATING":
      return a.numberValue !== null ? `${a.numberValue} / ${q.maxRating ?? 5}` : "";
    case "NPS":
      return a.numberValue !== null ? `${a.numberValue} / 10` : "";
    case "NUMERIC_RATING":
      return a.numberValue !== null ? `${a.numberValue} / ${q.scaleMax ?? 10}` : "";
    case "LINEAR_SCALE":
      return a.numberValue !== null ? `${a.numberValue} (${q.scaleMin ?? 1}–${q.scaleMax ?? 5})` : "";
    case "TEXT":
    case "LONG_TEXT":
      return a.textValue ?? "";
    default:
      return "";
  }
}

export type ResponseQuery = {
  search?: string;
  formId?: string;
  status?: "ALL" | "SUBMITTED" | "IN_PROGRESS";
  courseId?: string;
  batchId?: string;
  from?: Date;
  to?: Date;
};

function buildWhere(q: ResponseQuery): Prisma.FeedbackSubmissionWhereInput {
  const search = q.search?.trim();
  const and: Prisma.FeedbackSubmissionWhereInput[] = [];
  if (q.formId) and.push({ formId: q.formId });
  if (q.status && q.status !== "ALL") and.push({ status: q.status });
  if (q.courseId || q.batchId) {
    and.push({
      student: {
        is: {
          ...(q.courseId ? { courseId: q.courseId } : {}),
          ...(q.batchId ? { batchId: q.batchId } : {}),
        },
      },
    });
  }
  if (search) {
    and.push({
      OR: [
        { student: { is: { name: { contains: search, mode: "insensitive" } } } },
        { student: { is: { email: { contains: search, mode: "insensitive" } } } },
        { student: { is: { rollNumber: { contains: search, mode: "insensitive" } } } },
        { form: { is: { title: { contains: search, mode: "insensitive" } } } },
      ],
    });
  }
  if (q.from || q.to) {
    const range = { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) };
    and.push({
      OR: [
        { status: "SUBMITTED", submittedAt: range },
        { status: "IN_PROGRESS", startedAt: range },
      ],
    });
  }
  return and.length ? { AND: and } : {};
}

const rowSelect = {
  id: true,
  formId: true,
  studentId: true,
  status: true,
  startedAt: true,
  submittedAt: true,
  lastSavedAt: true,
  averageRating: true,
  timeSpentSecs: true,
  form: { select: { title: true, isAnonymous: true } },
  student: { select: { name: true, rollNumber: true, email: true, course: { select: { code: true } }, batch: { select: { name: true } } } },
  _count: { select: { answers: true } },
} satisfies Prisma.FeedbackSubmissionSelect;

type RowPayload = Prisma.FeedbackSubmissionGetPayload<{ select: typeof rowSelect }>;

function toRow(s: RowPayload): ResponseRow {
  const anon = s.form.isAnonymous;
  return {
    id: s.id,
    formId: s.formId,
    formTitle: s.form.title,
    studentId: anon ? "" : s.studentId,
    studentName: anon ? "Anonymous student" : s.student.name,
    rollNumber: anon ? "—" : s.student.rollNumber,
    courseCode: anon ? null : s.student.course?.code ?? null,
    batchName: anon ? null : s.student.batch?.name ?? null,
    anonymous: anon,
    status: s.status,
    submittedAt: s.submittedAt ? s.submittedAt.toISOString() : null,
    startedAt: s.startedAt.toISOString(),
    lastSavedAt: s.lastSavedAt.toISOString(),
    averageRating: s.averageRating,
    timeSpentSecs: s.timeSpentSecs,
    answersCount: s._count.answers,
  };
}

export async function listResponses(q: ResponseQuery & { page?: number; pageSize?: number; sort?: "recent" | "oldest" | "rating" }) {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, q.pageSize ?? 10));
  const where = buildWhere(q);
  const orderBy: Prisma.FeedbackSubmissionOrderByWithRelationInput[] =
    q.sort === "oldest"
      ? [{ submittedAt: { sort: "asc", nulls: "last" } }]
      : q.sort === "rating"
        ? [{ averageRating: { sort: "desc", nulls: "last" } }]
        : [{ submittedAt: { sort: "desc", nulls: "last" } }, { startedAt: "desc" }];

  const [total, rows] = await Promise.all([
    prisma.feedbackSubmission.count({ where }),
    prisma.feedbackSubmission.findMany({ where, select: rowSelect, orderBy, skip: (page - 1) * pageSize, take: pageSize }),
  ]);
  return { rows: rows.map(toRow), total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getResponseDetail(id: string): Promise<ResponseDetail | null> {
  const s = await prisma.feedbackSubmission.findUnique({
    where: { id },
    select: {
      ...rowSelect,
      answers: {
        include: { question: { include: { options: { orderBy: { order: "asc" } } } } },
      },
    },
  });
  if (!s) return null;
  const base = toRow(s);
  const answers = s.answers
    .slice()
    .sort((a, b) => a.question.order - b.question.order)
    .filter((a) => a.question.type !== "SECTION")
    .map((a) => ({
      questionId: a.questionId,
      questionTitle: a.question.title,
      questionType: a.question.type,
      answerText: formatAnswerText(a.question, a),
      numericValue: a.numberValue,
    }));
  return { ...base, answers };
}

export async function fetchResponseExportData(q: ResponseQuery & { limit?: number }) {
  const where = buildWhere(q);
  const [subs, forms] = await Promise.all([
    prisma.feedbackSubmission.findMany({
      where,
      orderBy: [{ submittedAt: "desc" }, { startedAt: "desc" }],
      take: q.limit ?? 5000,
      include: {
        form: { select: { title: true, isAnonymous: true, theme: true } },
        student: { select: { name: true, rollNumber: true, email: true, course: { select: { name: true, code: true } }, batch: { select: { name: true } } } },
        answers: { include: { question: { include: { options: { orderBy: { order: "asc" } } } } } },
      },
    }),
    prisma.feedbackForm.findMany({
      where: q.formId ? { id: q.formId } : {},
      include: { questions: { include: { options: { orderBy: { order: "asc" } } }, orderBy: { order: "asc" } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  return { subs, forms };
}
