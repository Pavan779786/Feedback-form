import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { batchUpdateSchema } from "@/lib/validation";
import { logActivity } from "@/lib/audit";
import { Prisma } from "@prisma/client";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const existing = await prisma.batch.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new ApiError("Batch not found", 404);
  const parsed = batchUpdateSchema.parse(await readJson(req));
  if (parsed.courseId) {
    const course = await prisma.course.findUnique({ where: { id: parsed.courseId }, select: { id: true } });
    if (!course) throw new ApiError("The selected course does not exist", 422);
  }
  try {
    const updated = await prisma.batch.update({
      where: { id },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.code !== undefined ? { code: parsed.code || null } : {}),
        ...(parsed.year !== undefined ? { year: parsed.year ?? null } : {}),
        ...(parsed.courseId !== undefined ? { courseId: parsed.courseId } : {}),
        ...(parsed.academicYearId !== undefined ? { academicYearId: parsed.academicYearId || null } : {}),
      },
      include: { course: { select: { id: true, name: true, code: true } }, _count: { select: { students: true } } },
    });
    await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Updated batch", "Batch", id, { name: updated.name });
    return json({ batch: updated });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ApiError("This course already has a batch with that name", 409);
    throw e;
  }
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const existing = await prisma.batch.findUnique({ where: { id }, select: { id: true, name: true, _count: { select: { students: true } } } });
  if (!existing) throw new ApiError("Batch not found", 404);
  await prisma.batch.delete({ where: { id } });
  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Deleted batch", "Batch", id, { name: existing.name });
  return json({ ok: true, note: `Deleted; ${existing._count.students} student(s) were unassigned from this batch.` });
});
