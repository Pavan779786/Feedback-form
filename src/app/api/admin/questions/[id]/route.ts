import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { questionUpdateSchema } from "@/lib/validation";
import { cleanQuestionPayload, toQuestionDTO } from "@/lib/forms";
import { validateAndNormaliseLogic } from "@/lib/questions";
import { logActivity } from "@/lib/audit";
import { Prisma } from "@prisma/client";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const existing = await prisma.feedbackQuestion.findUnique({ where: { id }, include: { options: true } });
  if (!existing) throw new ApiError("Question not found", 404);

  const parsed = questionUpdateSchema.parse(await readJson(req));
  const logic = parsed.logic === undefined ? undefined : await validateAndNormaliseLogic(prisma, existing.formId, id, parsed.logic);
  const clean = cleanQuestionPayload(parsed);

  const updated = await prisma.$transaction(async (tx) => {
    // sync options
    const keepIds: string[] = [];
    if (clean.options.length) {
      for (let i = 0; i < clean.options.length; i++) {
        const opt = clean.options[i];
        const prev = opt.id ? existing.options.find((o) => o.id === opt.id) : undefined;
        if (prev) {
          await tx.questionOption.update({ where: { id: prev.id }, data: { label: opt.label, order: i } });
          keepIds.push(prev.id);
        } else {
          const created = await tx.questionOption.create({ data: { questionId: id, label: opt.label, order: i } });
          keepIds.push(created.id);
        }
      }
    }
    const removeIds = existing.options.filter((o) => !keepIds.includes(o.id)).map((o) => o.id);
    if (removeIds.length) await tx.questionOption.deleteMany({ where: { id: { in: removeIds } } });

    const { options: _options, ...scalarClean } = clean;
    const data: Prisma.FeedbackQuestionUpdateInput = {
      type: parsed.type,
      title: parsed.title,
      description: parsed.description ?? null,
      ...scalarClean,
    };
    if (logic !== undefined) data.logic = logic === null ? Prisma.DbNull : logic;
    return tx.feedbackQuestion.update({ where: { id }, data, include: { options: { orderBy: { order: "asc" } } } });
  });

  await prisma.feedbackForm.update({ where: { id: existing.formId }, data: { updatedAt: new Date() } });
  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Updated question", "FeedbackQuestion", id, { title: updated.title });
  return json({ question: toQuestionDTO(updated) });
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const existing = await prisma.feedbackQuestion.findUnique({
    where: { id },
    include: { form: { select: { id: true, questions: { select: { id: true, order: true, logic: true } } } } },
  });
  if (!existing) throw new ApiError("Question not found", 404);
  const formId = existing.formId;

  await prisma.$transaction(async (tx) => {
    // remove conditions in other questions that point at this one
    const dependents = existing.form.questions.filter((q) => {
      const logic = q.logic as { questionId?: string } | null;
      return logic?.questionId === id;
    });
    for (const dep of dependents) {
      await tx.feedbackQuestion.update({ where: { id: dep.id }, data: { logic: Prisma.DbNull } });
    }
    await tx.feedbackQuestion.delete({ where: { id } });
    const remaining = await tx.feedbackQuestion.findMany({ where: { formId }, orderBy: { order: "asc" }, select: { id: true } });
    for (let i = 0; i < remaining.length; i++) {
      await tx.feedbackQuestion.update({ where: { id: remaining[i].id }, data: { order: i } });
    }
    await tx.feedbackForm.update({ where: { id: formId }, data: { updatedAt: new Date() } });
  });

  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Deleted question", "FeedbackQuestion", id, { title: existing.title });
  return json({ ok: true });
});
