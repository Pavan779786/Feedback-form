import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { academicYearUpdateSchema } from "@/lib/validation";
import { logActivity } from "@/lib/audit";
import { Prisma } from "@prisma/client";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const existing = await prisma.academicYear.findUnique({ where: { id }, select: { id: true, startDate: true, endDate: true } });
  if (!existing) throw new ApiError("Academic year not found", 404);
  const parsed = academicYearUpdateSchema.parse(await readJson(req));
  const start = parsed.startDate ? new Date(parsed.startDate) : existing.startDate;
  const end = parsed.endDate ? new Date(parsed.endDate) : existing.endDate;
  if (start >= end) throw new ApiError("End date must be after the start date", 422);
  try {
    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.isActive) await tx.academicYear.updateMany({ where: { id: { not: id } }, data: { isActive: false } });
      return tx.academicYear.update({
        where: { id },
        data: {
          ...(parsed.name !== undefined ? { name: parsed.name } : {}),
          startDate: start,
          endDate: end,
          ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
        },
      });
    });
    await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Updated academic year", "AcademicYear", id, { name: updated.name });
    return json({ year: updated });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ApiError("An academic year with this name already exists", 409);
    throw e;
  }
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const existing = await prisma.academicYear.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!existing) throw new ApiError("Academic year not found", 404);
  await prisma.academicYear.delete({ where: { id } });
  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Deleted academic year", "AcademicYear", id, { name: existing.name });
  return json({ ok: true });
});
