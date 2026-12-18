import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  await requireAdminApi();
  const { id } = await ctx.params;
  const body = await readJson(req);
  const existing = await prisma.contactMessage.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new ApiError("Message not found", 404);
  const updated = await prisma.contactMessage.update({ where: { id }, data: { isRead: body?.isRead ?? true } });
  return json({ message: { ...updated, createdAt: updated.createdAt.toISOString() } });
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  await requireAdminApi();
  const { id } = await ctx.params;
  const existing = await prisma.contactMessage.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new ApiError("Message not found", 404);
  await prisma.contactMessage.delete({ where: { id } });
  return json({ ok: true });
});
