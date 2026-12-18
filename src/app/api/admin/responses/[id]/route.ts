import { handler, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getResponseDetail } from "@/lib/responses";
import { logActivity } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, ctx: Ctx) => {
  await requireAdminApi();
  const { id } = await ctx.params;
  const detail = await getResponseDetail(id);
  if (!detail) throw new ApiError("Response not found", 404);
  return json({ response: detail });
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const existing = await prisma.feedbackSubmission.findUnique({ where: { id }, include: { form: { select: { title: true } } } });
  if (!existing) throw new ApiError("Response not found", 404);
  await prisma.feedbackSubmission.delete({ where: { id } });
  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Deleted feedback response", "FeedbackSubmission", id, { form: existing.form.title });
  return json({ ok: true });
});
