import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { courseSchema } from "@/lib/validation";
import { logActivity } from "@/lib/audit";
import { Prisma } from "@prisma/client";

export const GET = handler(async () => {
  await requireAdminApi();
  const courses = await prisma.course.findMany({
    include: {
      academicYear: { select: { id: true, name: true } },
      _count: { select: { batches: true, students: true } },
    },
    orderBy: { name: "asc" },
  });
  return json({ courses });
});

export const POST = handler(async (req: Request) => {
  const session = await requireAdminApi();
  const parsed = courseSchema.parse(await readJson(req));
  try {
    const created = await prisma.course.create({
      data: {
        name: parsed.name,
        code: parsed.code.toUpperCase(),
        department: parsed.department || null,
        facultyName: parsed.facultyName || null,
        description: parsed.description || null,
        academicYearId: parsed.academicYearId || null,
      },
      include: { _count: { select: { batches: true, students: true } } },
    });
    await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Created course", "Course", created.id, { name: created.name, code: created.code });
    return json({ course: created }, { status: 201 });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ApiError("A course with this code already exists", 409);
    throw e;
  }
});
