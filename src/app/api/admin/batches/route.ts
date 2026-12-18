import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { batchSchema } from "@/lib/validation";
import { logActivity } from "@/lib/audit";
import { Prisma } from "@prisma/client";

export const GET = handler(async () => {
  await requireAdminApi();
  const batches = await prisma.batch.findMany({
    include: {
      course: { select: { id: true, name: true, code: true } },
      academicYear: { select: { id: true, name: true } },
      _count: { select: { students: true } },
    },
    orderBy: [{ course: { name: "asc" } }, { name: "asc" }],
  });
  return json({ batches });
});

export const POST = handler(async (req: Request) => {
  const session = await requireAdminApi();
  const parsed = batchSchema.parse(await readJson(req));
  const course = await prisma.course.findUnique({ where: { id: parsed.courseId }, select: { id: true, academicYearId: true } });
  if (!course) throw new ApiError("The selected course does not exist", 422);
  try {
    const created = await prisma.batch.create({
      data: {
        name: parsed.name,
        code: parsed.code || null,
        year: parsed.year ?? null,
        courseId: parsed.courseId,
        academicYearId: parsed.academicYearId ?? course.academicYearId ?? null,
      },
      include: { course: { select: { id: true, name: true, code: true } }, _count: { select: { students: true } } },
    });
    await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Created batch", "Batch", created.id, { name: created.name });
    return json({ batch: created }, { status: 201 });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ApiError("This course already has a batch with that name", 409);
    throw e;
  }
});
