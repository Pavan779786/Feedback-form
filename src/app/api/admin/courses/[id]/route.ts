import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { courseUpdateSchema } from "@/lib/validation";
import { logActivity } from "@/lib/audit";
import { Prisma } from "@prisma/client";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const existing = await prisma.course.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!existing) throw new ApiError("Course not found", 404);
  const parsed = courseUpdateSchema.parse(await readJson(req));
  try {
    const updated = await prisma.course.update({
      where: { id },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.code !== undefined ? { code: parsed.code.toUpperCase() } : {}),
        ...(parsed.department !== undefined ? { department: parsed.department || null } : {}),
        ...(parsed.facultyName !== undefined ? { facultyName: parsed.facultyName || null } : {}),
        ...(parsed.description !== undefined ? { description: parsed.description || null } : {}),
        ...(parsed.academicYearId !== undefined ? { academicYearId: parsed.academicYearId || null } : {}),
      },
      include: { _count: { select: { batches: true, students: true } } },
    });
    await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Updated course", "Course", id, { name: updated.name });
    return json({ course: updated });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ApiError("A course with this code already exists", 409);
    throw e;
  }
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const existing = await prisma.course.findUnique({ where: { id }, select: { id: true, name: true, _count: { select: { batches: true, students: true } } } });
  if (!existing) throw new ApiError("Course not found", 404);
  await prisma.course.delete({ where: { id } });
  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Deleted course", "Course", id, { name: existing.name });
  return json({ ok: true, note: `Deleted with ${existing._count.batches} batch(es); ${existing._count.students} student(s) were unassigned.` });
});
