import "server-only";
import { prisma } from "./prisma";
import { matchesForm } from "./audience";
import { formPhase, normalizeRating, RATING_TYPES, type QuestionTypeKey } from "./constants";
import { answerError, averageFromAnswers, toAnswerMap, validateAll, type RunnerAnswer, type RunnerQuestion } from "./answers";
import { ApiError } from "./api";
import { logActivity } from "./audit";
import type { AnswerValue } from "./logic";

export type StudentFormItem = {
  formId: string;
  title: string;
  description: string | null;
  theme: string;
  estimatedMinutes: number;
  anonymous: boolean;
  deadline: string | null;
  startAt: string | null;
  questionCount: number;
  phase: "live" | "scheduled" | "missed";
  submission: {
    id: string;
    status: "IN_PROGRESS" | "SUBMITTED";
    submittedAt: string | null;
    savedAt: string;
    avgRating: number | null;
    answeredCount: number;
  } | null;
};

export async function getStudentAssignments(studentId: string) {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { course: true, batch: true },
  });
  if (!student || !student.isActive) return null;

  const [forms, subs] = await Promise.all([
    prisma.feedbackForm.findMany({
      where: { status: { in: ["PUBLISHED", "CLOSED"] } },
      include: {
        formBatches: { select: { batchId: true } },
        formCourses: { select: { courseId: true } },
        _count: { select: { questions: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.feedbackSubmission.findMany({
      where: { studentId },
      include: { _count: { select: { answers: true } } },
    }),
  ]);

  const subByForm = new Map(subs.map((s) => [s.formId, s]));
  const items: StudentFormItem[] = [];

  for (const f of forms) {
    if (!matchesForm(student, f)) continue;
    const sub = subByForm.get(f.id);
    const phase = formPhase(f);
    const live = phase === "live";
    const itemPhase: StudentFormItem["phase"] = live ? "live" : phase === "scheduled" ? "scheduled" : "missed";
    // Closed / expired forms without a submission are not actionable — skip them.
    if (!live && !sub) continue;
    items.push({
      formId: f.id,
      title: f.title,
      description: f.description,
      theme: f.theme,
      estimatedMinutes: f.estimatedMinutes,
      anonymous: f.isAnonymous,
      deadline: f.deadline ? f.deadline.toISOString() : null,
      startAt: f.startAt ? f.startAt.toISOString() : null,
      questionCount: f._count.questions,
      phase: itemPhase,
      submission: sub
        ? {
            id: sub.id,
            status: sub.status,
            submittedAt: sub.submittedAt ? sub.submittedAt.toISOString() : null,
            savedAt: sub.lastSavedAt.toISOString(),
            avgRating: sub.averageRating,
            answeredCount: sub._count.answers,
          }
        : null,
    });
  }

  const pending = items
    .filter((i) => i.phase === "live" && i.submission?.status !== "SUBMITTED")
    .sort((a, b) => {
      if (!a.deadline) return 1;
      if (!b.deadline) return -1;
      return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
    });
  const upcoming = items.filter((i) => i.phase === "scheduled").sort((a, b) => new Date(a.startAt ?? 0).getTime() - new Date(b.startAt ?? 0).getTime());
  const completed = items
    .filter((i) => i.submission?.status === "SUBMITTED")
    .sort((a, b) => new Date(b.submission?.submittedAt ?? 0).getTime() - new Date(a.submission?.submittedAt ?? 0).getTime());

  return { student, items, pending, upcoming, completed };
}

type EnsureResult =
  | { ok: true; submissionId: string; resumed: boolean }
  | { ok: false; reason: "inactive" | "not_found" | "forbidden" | "already_submitted" | "unavailable" | "scheduled" | "expired"; message: string };

export async function ensureStudentSubmission(formId: string, studentId: string): Promise<EnsureResult> {
  const student = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true, isActive: true, courseId: true, batchId: true } });
  if (!student || !student.isActive) return { ok: false, reason: "inactive", message: "Your student account is inactive. Please contact the administration." };

  const form = await prisma.feedbackForm.findUnique({
    where: { id: formId },
    include: { formBatches: { select: { batchId: true } }, formCourses: { select: { courseId: true } } },
  });
  if (!form) return { ok: false, reason: "not_found", message: "This feedback form does not exist." };
  if (!matchesForm(student, form)) return { ok: false, reason: "forbidden", message: "This feedback form is not assigned to you." };

  const existing = await prisma.feedbackSubmission.findUnique({
    where: { formId_studentId: { formId, studentId } },
    select: { id: true, status: true },
  });
  if (existing?.status === "SUBMITTED") {
    return { ok: false, reason: "already_submitted", message: "You have already submitted this feedback form." };
  }

  const now = Date.now();
  if (form.status === "DRAFT") return { ok: false, reason: "unavailable", message: "This feedback form has not been published yet." };
  if (form.status === "CLOSED" || form.status === "ARCHIVED") return { ok: false, reason: "unavailable", message: "This feedback window is closed." };
  if (form.startAt && form.startAt.getTime() > now) {
    return { ok: false, reason: "scheduled", message: `This form opens on ${form.startAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.` };
  }
  if (form.deadline && form.deadline.getTime() < now) {
    return { ok: false, reason: "expired", message: "The deadline for this feedback form has passed." };
  }
  if (existing) return { ok: true, submissionId: existing.id, resumed: true };

  try {
    const created = await prisma.feedbackSubmission.create({
      data: { formId, studentId, status: "IN_PROGRESS" },
      select: { id: true },
    });
    await logActivity({ type: "STUDENT", id: studentId, name: (await prisma.student.findUnique({ where: { id: studentId }, select: { name: true } }))?.name ?? "Student" }, "Started feedback form", "FeedbackForm", formId);
    return { ok: true, submissionId: created.id, resumed: false };
  } catch {
    const again = await prisma.feedbackSubmission.findUnique({ where: { formId_studentId: { formId, studentId } }, select: { id: true, status: true } });
    if (again) {
      if (again.status === "SUBMITTED") return { ok: false, reason: "already_submitted", message: "You have already submitted this feedback form." };
      return { ok: true, submissionId: again.id, resumed: true };
    }
    throw new ApiError("Could not start this feedback form. Please try again.", 500);
  }
}

export async function getRunnerQuestions(formId: string) {
  const questions = await prisma.feedbackQuestion.findMany({
    where: { formId },
    include: { options: { orderBy: { order: "asc" } } },
    orderBy: { order: "asc" },
  });
  return questions.map((q) => ({
    id: q.id,
    type: q.type as string,
    title: q.title,
    description: q.description,
    required: q.required,
    order: q.order,
    maxRating: q.maxRating,
    scaleMin: q.scaleMin,
    scaleMax: q.scaleMax,
    minLabel: q.minLabel,
    maxLabel: q.maxLabel,
    logic: q.logic,
    options: q.options.map((o) => ({ id: o.id, label: o.label, order: o.order })),
  })) satisfies RunnerQuestion[];
}

function normaliseAnswerForQuestion(
  q: { id: string; type: string; maxRating: number | null; scaleMin: number | null; scaleMax: number | null; options: { id: string }[] },
  input: RunnerAnswer,
): { empty: true } | { empty: false; data: { textValue: string | null; numberValue: number | null; optionId: string | null; optionIds: string[] }; value: AnswerValue } {
  const optionIds = (input.optionIds ?? []).filter((id) => q.options.some((o) => o.id === id));
  const optionId = input.optionId && q.options.some((o) => o.id === input.optionId) ? input.optionId : null;
  const text = (input.textValue ?? "").trim();
  const numRaw = input.numberValue;
  const hasNum = numRaw !== null && numRaw !== undefined && !Number.isNaN(Number(numRaw));
  const num = hasNum ? Number(numRaw) : null;

  const value: AnswerValue = { textValue: null, numberValue: null, optionId: null, optionIds: [] };

  switch (q.type) {
    case "SINGLE_CHOICE":
    case "DROPDOWN":
      if (!optionId) return { empty: true };
      value.optionId = optionId;
      break;
    case "MULTIPLE_CHOICE":
    case "MULTIPLE_SELECT":
      if (!optionIds.length) return { empty: true };
      value.optionIds = optionIds;
      break;
    case "YES_NO":
      if (text !== "YES" && text !== "NO") return { empty: true };
      value.textValue = text;
      break;
    case "TEXT":
    case "LONG_TEXT": {
      const max = q.type === "TEXT" ? 300 : 5000;
      if (!text) return { empty: true };
      value.textValue = text.slice(0, max);
      break;
    }
    case "STAR_RATING":
    case "NUMERIC_RATING":
    case "LINEAR_SCALE":
    case "NPS":
      if (num === null) return { empty: true };
      value.numberValue = num;
      break;
    default:
      return { empty: true };
  }

  const err = answerError(
    {
      id: q.id,
      type: q.type,
      title: "",
      description: null,
      required: false,
      order: 0,
      maxRating: q.maxRating,
      scaleMin: q.scaleMin,
      scaleMax: q.scaleMax,
      minLabel: null,
      maxLabel: null,
      logic: null,
      options: q.options as RunnerQuestion["options"],
    },
    value,
  );
  if (err) throw new ApiError(err, 422);

  return {
    empty: false,
    value,
    data: {
      textValue: value.textValue ?? null,
      numberValue: value.numberValue ?? null,
      optionId: value.optionId ?? null,
      optionIds: value.optionIds ?? [],
    },
  };
}

async function assertEditableSubmission(submissionId: string, studentId: string) {
  const submission = await prisma.feedbackSubmission.findUnique({
    where: { id: submissionId },
    include: {
      form: {
        include: {
          formBatches: { select: { batchId: true } },
          formCourses: { select: { courseId: true } },
          questions: { include: { options: { orderBy: { order: "asc" } } }, orderBy: { order: "asc" } },
        },
      },
    },
  });
  if (!submission || submission.studentId !== studentId) throw new ApiError("Submission not found", 404);
  if (submission.status === "SUBMITTED") throw new ApiError("This feedback has already been submitted", 409);
  const form = submission.form;
  const now = Date.now();
  if (form.status !== "PUBLISHED") throw new ApiError("This feedback window is closed", 403);
  if (form.startAt && form.startAt.getTime() > now) throw new ApiError("This feedback form is not open yet", 403);
  if (form.deadline && form.deadline.getTime() < now) throw new ApiError("The deadline for this feedback form has passed", 403);
  return submission;
}

export async function saveStudentAnswers(submissionId: string, studentId: string, answers: RunnerAnswer[]) {
  const submission = await assertEditableSubmission(submissionId, studentId);
  const questions = submission.form.questions;
  const qById = new Map(questions.map((q) => [q.id, q]));
  const existing = await prisma.feedbackAnswer.findMany({ where: { submissionId } });
  const existingByQ = new Map(existing.map((a) => [a.questionId, a]));

  let saved = 0;
  const ops: Promise<unknown>[] = [];

  for (const input of answers) {
    const q = qById.get(input.questionId);
    if (!q || q.type === "SECTION") continue;
    const norm = normaliseAnswerForQuestion(q, input);
    const prev = existingByQ.get(input.questionId);
    if (norm.empty) {
      if (prev) ops.push(prisma.feedbackAnswer.delete({ where: { id: prev.id } }));
      continue;
    }
    saved++;
    if (prev) {
      ops.push(prisma.feedbackAnswer.update({ where: { id: prev.id }, data: { ...norm.data, updatedAt: new Date() } }));
    } else {
      ops.push(prisma.feedbackAnswer.create({ data: { submissionId, questionId: q.id, ...norm.data } }));
    }
  }

  if (ops.length) await prisma.$transaction(ops as never[]);
  await prisma.feedbackSubmission.update({ where: { id: submissionId }, data: { lastSavedAt: new Date() } });
  return { saved, savedAt: new Date().toISOString() };
}

export async function submitStudentSubmission(submissionId: string, studentId: string, opts?: { timeSpentSecs?: number; answers?: RunnerAnswer[] }) {
  if (opts?.answers?.length) {
    await saveStudentAnswers(submissionId, studentId, opts.answers);
  }
  const submission = await assertEditableSubmission(submissionId, studentId);
  const questions = submission.form.questions.map((q) => ({
    id: q.id,
    type: q.type as string,
    title: q.title,
    description: q.description,
    required: q.required,
    order: q.order,
    maxRating: q.maxRating,
    scaleMin: q.scaleMin,
    scaleMax: q.scaleMax,
    minLabel: q.minLabel,
    maxLabel: q.maxLabel,
    logic: q.logic,
    options: q.options.map((o) => ({ id: o.id, label: o.label, order: o.order })),
  })) satisfies RunnerQuestion[];

  const answers = await prisma.feedbackAnswer.findMany({ where: { submissionId } });
  const answerMap = toAnswerMap(
    answers.map((a) => ({ questionId: a.questionId, textValue: a.textValue, numberValue: a.numberValue, optionId: a.optionId, optionIds: a.optionIds })),
  );
  const validation = validateAll(questions, answerMap);
  if (!validation.ok) {
    throw new ApiError("Please answer all required questions before submitting", 422, validation.missing);
  }
  const avg = averageFromAnswers(questions, answerMap);
  const now = new Date();
  const updated = await prisma.feedbackSubmission.update({
    where: { id: submissionId },
    data: {
      status: "SUBMITTED",
      submittedAt: now,
      lastSavedAt: now,
      averageRating: avg,
      timeSpentSecs: opts?.timeSpentSecs ?? null,
    },
    include: { student: { select: { name: true } }, form: { select: { title: true, isAnonymous: true } } },
  });

  await logActivity(
    { type: "STUDENT", id: studentId, name: updated.form.isAnonymous ? "Anonymous student" : updated.student.name },
    "Submitted feedback",
    "FeedbackForm",
    submission.formId,
    { submissionId, form: updated.form.title },
  );

  return { averageRating: avg, submittedAt: now.toISOString() };
}

export { normalizeRating, RATING_TYPES, type QuestionTypeKey };
