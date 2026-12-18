import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { studentUpdateSchema } from "@/lib/validation";
import { logActivity } from "@/lib/audit";
import { getStudentDetail } from "@/lib/students";
import { Prisma } from "@prisma/client";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, ctx: Ctx) => {
  await requireAdminApi();
  const { id } = await ctx.params;
  const student = await getStudentDetail(id);
  if (!student) throw new ApiError("Student not found", 404);
  return json({ student });
});

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const existing = await prisma.student.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!existing) throw new ApiError("Student not found", 404);
  const parsed = studentUpdateSchema.parse(await readJson(req));

  let courseId: string | null | undefined = parsed.courseId === undefined ? undefined : parsed.courseId || null;
  let batchId: string | null | undefined = parsed.batchId === undefined ? undefined : parsed.batchId || null;

  if (batchId) {
    const batch = await prisma.batch.findUnique({ where: { id: batchId }, select: { id: true, courseId: true } });
    if (!batch) throw new ApiError("The selected batch does not exist", 422);
    if (courseId === undefined) {
      // moving to a batch: keep course consistent only when no explicit course change was requested
      courseId = batch.courseId;
    } else if (courseId && courseId !== batch.courseId) {
      throw new ApiError("The selected batch does not belong to the chosen course", 422);
    }
  } else if (courseId) {
    if (batchId === undefined) batchId = null;
  }
  if (batchId === null && courseId === undefined) {
    // clearing batch only
  }

  try {
    const updated = await prisma.student.update({
      where: { id },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.email !== undefined ? { email: parsed.email } : {}),
        ...(parsed.rollNumber !== undefined ? { rollNumber: parsed.rollNumber } : {}),
        ...(parsed.phone !== undefined ? { phone: parsed.phone || null } : {}),
        ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
        ...(courseId !== undefined ? { courseId } : {}),
        ...(batchId !== undefined ? { batchId } : {}),
        ...(parsed.password ? { passwordHash: await hashPassword(parsed.password) } : {}),
      },
      select: { id: true, name: true, email: true, rollNumber: true },
    });
    await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Updated student", "Student", id, { name: updated.name });
    return json({ student: updated });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new ApiError("A student with this email or roll number already exists", 409);
    }
    throw e;
  }
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const existing = await prisma.student.findUnique({ where: { id }, select: { id: true, name: true, email: true } });
  if (!existing) throw new ApiError("Student not found", 404);
  await prisma.student.delete({ where: { id } });
  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Deleted student", "Student", id, { name: existing.name, email: existing.email });
  return json({ ok: true });
});
