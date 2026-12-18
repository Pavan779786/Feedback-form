import { handler, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formInclude } from "@/lib/forms";
import { logActivity } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handler(async (_req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const source = await prisma.feedbackForm.findUnique({
    where: { id },
    include: {
      questions: { include: { options: { orderBy: { order: "asc" } } }, orderBy: { order: "asc" } },
      formBatches: true,
      formCourses: true,
    },
  });
  if (!source) throw new ApiError("Feedback form not found", 404);

  const copy = await prisma.$transaction(async (tx) => {
    const created = await tx.feedbackForm.create({
      data: {
        title: `${source.title} (Copy)`.slice(0, 160),
        description: source.description,
        status: "DRAFT",
        targetType: source.targetType,
        isAnonymous: source.isAnonymous,
        theme: source.theme,
        estimatedMinutes: source.estimatedMinutes,
        startAt: source.startAt,
        deadline: source.deadline,
        publishedAt: null,
        welcomeTitle: source.welcomeTitle,
        welcomeMessage: source.welcomeMessage,
        thankYouTitle: source.thankYouTitle,
        thankYouMessage: source.thankYouMessage,
        createdById: session.sub,
        formBatches: source.formBatches.length ? { create: source.formBatches.map((b) => ({ batchId: b.batchId })) } : undefined,
        formCourses: source.formCourses.length ? { create: source.formCourses.map((c) => ({ courseId: c.courseId })) } : undefined,
      },
    });

    const idMap = new Map<string, string>();
    for (const q of source.questions) {
      const nq = await tx.feedbackQuestion.create({
        data: {
          formId: created.id,
          type: q.type,
          title: q.title,
          description: q.description,
          required: q.required,
          order: q.order,
          maxRating: q.maxRating,
          scaleMin: q.scaleMin,
          scaleMax: q.scaleMax,
          minLabel: q.minLabel,
          maxLabel: q.maxLabel,
          options: q.options.length ? { create: q.options.map((o) => ({ label: o.label, order: o.order })) } : undefined,
        },
      });
      idMap.set(q.id, nq.id);
    }
    // remap conditional logic to the new question ids
    for (const q of source.questions) {
      const logic = q.logic as { questionId?: string; operator?: string; value?: unknown } | null;
      if (!logic || typeof logic.questionId !== "string") continue;
      const newId = idMap.get(q.id);
      const target = idMap.get(logic.questionId);
      if (newId && target) {
        await tx.feedbackQuestion.update({ where: { id: newId }, data: { logic: { ...logic, questionId: target } as object } });
      }
    }
    return tx.feedbackForm.findUniqueOrThrow({ where: { id: created.id }, include: formInclude });
  });

  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Duplicated feedback form", "FeedbackForm", copy.id, { source: source.title });
  return json({ id: copy.id }, { status: 201 });
});
