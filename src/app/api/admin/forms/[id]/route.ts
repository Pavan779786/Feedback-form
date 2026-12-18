import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formUpdateSchema, optionalDate } from "@/lib/validation";
import { formInclude, getFormForBuilder, toFormDTO } from "@/lib/forms";
import { logActivity } from "@/lib/audit";
import type { Prisma } from "@prisma/client";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, ctx: Ctx) => {
  await requireAdminApi();
  const { id } = await ctx.params;
  const form = await getFormForBuilder(id);
  if (!form) throw new ApiError("Feedback form not found", 404);
  return json({ form });
});

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const existing = await prisma.feedbackForm.findUnique({
    where: { id },
    include: { formBatches: true, formCourses: true },
  });
  if (!existing) throw new ApiError("Feedback form not found", 404);

  const parsed = formUpdateSchema.parse(await readJson(req));

  const data: Prisma.FeedbackFormUpdateInput = {};
  if (parsed.title !== undefined) data.title = parsed.title;
  if (parsed.description !== undefined) data.description = parsed.description ?? null;
  if (parsed.isAnonymous !== undefined) data.isAnonymous = parsed.isAnonymous;
  if (parsed.theme !== undefined) data.theme = parsed.theme;
  if (parsed.estimatedMinutes !== undefined) data.estimatedMinutes = parsed.estimatedMinutes;
  if (parsed.welcomeTitle !== undefined) data.welcomeTitle = parsed.welcomeTitle ?? null;
  if (parsed.welcomeMessage !== undefined) data.welcomeMessage = parsed.welcomeMessage ?? null;
  if (parsed.thankYouTitle !== undefined) data.thankYouTitle = parsed.thankYouTitle ?? null;
  if (parsed.thankYouMessage !== undefined) data.thankYouMessage = parsed.thankYouMessage ?? null;

  const startAt = optionalDate(parsed.startAt);
  if (startAt !== undefined) data.startAt = startAt;
  const deadline = optionalDate(parsed.deadline);
  if (deadline !== undefined) data.deadline = deadline;

  const newStart = startAt === undefined ? existing.startAt : startAt;
  const newDeadline = deadline === undefined ? existing.deadline : deadline;
  if (newStart && newDeadline && newDeadline <= newStart) {
    throw new ApiError("Deadline must be after the start date", 422);
  }

  const targetType = parsed.targetType ?? existing.targetType;
  const batchIds = targetType === "BATCH" ? parsed.batchIds ?? existing.formBatches.map((b) => b.batchId) : [];
  const courseIds = targetType === "COURSE" ? parsed.courseIds ?? existing.formCourses.map((c) => c.courseId) : [];
  if (targetType === "BATCH" && batchIds.length === 0) throw new ApiError("Select at least one batch", 422);
  if (targetType === "COURSE" && courseIds.length === 0) throw new ApiError("Select at least one course", 422);
  if (targetType !== existing.targetType || parsed.batchIds !== undefined || parsed.courseIds !== undefined) {
    if (batchIds.length) {
      const count = await prisma.batch.count({ where: { id: { in: batchIds } } });
      if (count !== batchIds.length) throw new ApiError("One or more selected batches no longer exist", 422);
    }
    if (courseIds.length) {
      const count = await prisma.course.count({ where: { id: { in: courseIds } } });
      if (count !== courseIds.length) throw new ApiError("One or more selected courses no longer exist", 422);
    }
    data.targetType = targetType;
    data.formBatches = { deleteMany: {}, create: batchIds.map((batchId) => ({ batchId })) };
    data.formCourses = { deleteMany: {}, create: courseIds.map((courseId) => ({ courseId })) };
  }

  const updated = await prisma.feedbackForm.update({ where: { id }, data, include: formInclude });
  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Updated feedback form", "FeedbackForm", id, {
    title: updated.title,
    ...(parsed.deadline !== undefined ? { deadline: deadline ? deadline.toISOString() : null } : {}),
  });
  return json({ form: toFormDTO(updated) });
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const form = await prisma.feedbackForm.findUnique({ where: { id }, select: { id: true, title: true } });
  if (!form) throw new ApiError("Feedback form not found", 404);
  await prisma.feedbackForm.delete({ where: { id } });
  // Remove stale in-app notifications that link to the deleted form.
  await prisma.notification.deleteMany({ where: { link: { contains: `/student/feedback/${id}` } } });
  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Deleted feedback form", "FeedbackForm", id, { title: form.title });
  return json({ ok: true });
});
