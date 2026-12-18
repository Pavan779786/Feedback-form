import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formCreateSchema, optionalDate } from "@/lib/validation";
import { formInclude, getFormList, toFormDTO } from "@/lib/forms";
import { logActivity } from "@/lib/audit";

export const GET = handler(async (req: Request) => {
  await requireAdminApi();
  const url = new URL(req.url);
  const forms = await getFormList({
    status: url.searchParams.get("status") ?? undefined,
    search: url.searchParams.get("search")?.trim() || undefined,
  });
  return json({ forms });
});

export const POST = handler(async (req: Request) => {
  const session = await requireAdminApi();
  const body = await readJson(req);
  const parsed = formCreateSchema.parse(body);
  const startAt = optionalDate(parsed.startAt) ?? null;
  const deadline = optionalDate(parsed.deadline) ?? null;
  if (startAt && deadline && deadline <= startAt) throw new ApiError("Deadline must be after the start date", 422);

  const targetType = parsed.targetType ?? "ALL";
  const batchIds = targetType === "BATCH" ? parsed.batchIds ?? [] : [];
  const courseIds = targetType === "COURSE" ? parsed.courseIds ?? [] : [];

  if (batchIds.length) {
    const count = await prisma.batch.count({ where: { id: { in: batchIds } } });
    if (count !== batchIds.length) throw new ApiError("One or more selected batches no longer exist", 422);
  }
  if (courseIds.length) {
    const count = await prisma.course.count({ where: { id: { in: courseIds } } });
    if (count !== courseIds.length) throw new ApiError("One or more selected courses no longer exist", 422);
  }

  const created = await prisma.feedbackForm.create({
    data: {
      title: parsed.title,
      description: parsed.description ?? null,
      status: "DRAFT",
      targetType,
      isAnonymous: parsed.isAnonymous ?? false,
      theme: parsed.theme ?? "violet",
      estimatedMinutes: parsed.estimatedMinutes ?? 5,
      startAt,
      deadline,
      welcomeTitle: parsed.welcomeTitle ?? null,
      welcomeMessage: parsed.welcomeMessage ?? null,
      thankYouTitle: parsed.thankYouTitle ?? null,
      thankYouMessage: parsed.thankYouMessage ?? null,
      createdById: session.sub,
      formBatches: batchIds.length ? { create: batchIds.map((batchId) => ({ batchId })) } : undefined,
      formCourses: courseIds.length ? { create: courseIds.map((courseId) => ({ courseId })) } : undefined,
    },
    include: formInclude,
  });
  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Created feedback form", "FeedbackForm", created.id, { title: created.title });
  return json({ form: toFormDTO(created) }, { status: 201 });
});
