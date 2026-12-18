import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { questionInputSchema, reorderSchema } from "@/lib/validation";
import { cleanQuestionPayload, toQuestionDTO } from "@/lib/forms";
import { validateAndNormaliseLogic } from "@/lib/questions";
import { logActivity } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handler(async (req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id: formId } = await ctx.params;
  const form = await prisma.feedbackForm.findUnique({ where: { id: formId }, select: { id: true, title: true } });
  if (!form) throw new ApiError("Feedback form not found", 404);

  const parsed = questionInputSchema.parse(await readJson(req));
  const logic = await validateAndNormaliseLogic(prisma, formId, null, parsed.logic);
  const clean = cleanQuestionPayload(parsed);
  const last = await prisma.feedbackQuestion.findFirst({ where: { formId }, orderBy: { order: "desc" }, select: { order: true } });

  const created = await prisma.feedbackQuestion.create({
    data: {
      formId,
      type: parsed.type,
      title: parsed.title,
      description: parsed.description ?? null,
      order: (last?.order ?? -1) + 1,
      logic: logic ?? undefined,
      ...clean,
      options: clean.options.length ? { create: clean.options.map((o, i) => ({ label: o.label, order: i })) } : undefined,
    },
    include: { options: { orderBy: { order: "asc" } } },
  });
  await prisma.feedbackForm.update({ where: { id: formId }, data: { updatedAt: new Date() } });
  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Added question", "FeedbackForm", formId, { title: parsed.title, type: parsed.type });
  return json({ question: toQuestionDTO(created) }, { status: 201 });
});

/** Reorder questions: body { ids: string[] } in the desired order. */
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id: formId } = await ctx.params;
  const { ids } = reorderSchema.parse(await readJson(req));
  const existing = await prisma.feedbackQuestion.findMany({ where: { formId }, select: { id: true } });
  const existingIds = new Set(existing.map((q) => q.id));
  if (ids.length !== existing.length || ids.some((id) => !existingIds.has(id)) || new Set(ids).size !== ids.length) {
    throw new ApiError("Question order is out of sync. Refresh and try again.", 409);
  }
  await prisma.$transaction(
    ids.map((id, index) => prisma.feedbackQuestion.update({ where: { id }, data: { order: index } })),
  );
  await prisma.feedbackForm.update({ where: { id: formId }, data: { updatedAt: new Date() } });
  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Reordered questions", "FeedbackForm", formId);
  return json({ ok: true });
});
