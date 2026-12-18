import { handler, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toQuestionDTO } from "@/lib/forms";
import { logActivity } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handler(async (_req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const source = await prisma.feedbackQuestion.findUnique({ where: { id }, include: { options: { orderBy: { order: "asc" } } } });
  if (!source) throw new ApiError("Question not found", 404);

  const created = await prisma.$transaction(async (tx) => {
    await tx.feedbackQuestion.updateMany({
      where: { formId: source.formId, order: { gt: source.order } },
      data: { order: { increment: 1 } },
    });
    const copy = await tx.feedbackQuestion.create({
      data: {
        formId: source.formId,
        type: source.type,
        title: source.title,
        description: source.description,
        required: source.required,
        order: source.order + 1,
        maxRating: source.maxRating,
        scaleMin: source.scaleMin,
        scaleMax: source.scaleMax,
        minLabel: source.minLabel,
        maxLabel: source.maxLabel,
        logic: source.logic ?? undefined,
        options: source.options.length ? { create: source.options.map((o) => ({ label: o.label, order: o.order })) } : undefined,
      },
      include: { options: { orderBy: { order: "asc" } } },
    });
    // if the source had a condition on itself, point the copy to the copy
    const logic = source.logic as { questionId?: string } | null;
    if (logic?.questionId === source.id) {
      const updated = await tx.feedbackQuestion.update({
        where: { id: copy.id },
        data: { logic: { ...logic, questionId: copy.id } as object },
        include: { options: { orderBy: { order: "asc" } } },
      });
      return updated;
    }
    await tx.feedbackForm.update({ where: { id: source.formId }, data: { updatedAt: new Date() } });
    return copy;
  });

  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Duplicated question", "FeedbackQuestion", created.id, { title: created.title });
  return json({ question: toQuestionDTO(created) }, { status: 201 });
});
