import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { studentCreateSchema } from "@/lib/validation";
import { logActivity } from "@/lib/audit";
import { listStudents } from "@/lib/students";
import { Prisma } from "@prisma/client";

export const GET = handler(async (req: Request) => {
  await requireAdminApi();
  const url = new URL(req.url);
  const result = await listStudents({
    search: url.searchParams.get("search") ?? undefined,
    courseId: url.searchParams.get("courseId") ?? undefined,
    batchId: url.searchParams.get("batchId") ?? undefined,
    status: (url.searchParams.get("status") as "all" | "active" | "inactive" | null) ?? "all",
    page: Number(url.searchParams.get("page") || 1),
    pageSize: Number(url.searchParams.get("pageSize") || 10),
    sort: (url.searchParams.get("sort") as "name" | "recent" | "roll" | null) ?? "recent",
  });
  return json(result);
});

export const POST = handler(async (req: Request) => {
  const session = await requireAdminApi();
  const parsed = studentCreateSchema.parse(await readJson(req));

  let courseId = parsed.courseId || null;
  const batchId = parsed.batchId || null;
  if (batchId) {
    const batch = await prisma.batch.findUnique({ where: { id: batchId }, select: { id: true, courseId: true } });
    if (!batch) throw new ApiError("The selected batch does not exist", 422);
    if (courseId && courseId !== batch.courseId) throw new ApiError("The selected batch does not belong to the chosen course", 422);
    courseId = batch.courseId;
  }
  if (courseId) {
    const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true } });
    if (!course) throw new ApiError("The selected course does not exist", 422);
  }

  try {
    const passwordHash = await hashPassword(parsed.password || "Student@123");
    const created = await prisma.student.create({
      data: {
        name: parsed.name,
        email: parsed.email,
        rollNumber: parsed.rollNumber,
        phone: parsed.phone || null,
        courseId,
        batchId,
        passwordHash,
        isActive: parsed.isActive ?? true,
      },
      select: { id: true, name: true, email: true, rollNumber: true },
    });
    await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Added student", "Student", created.id, { name: created.name, rollNumber: created.rollNumber });
    return json({ student: created }, { status: 201 });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new ApiError("A student with this email or roll number already exists", 409);
    }
    throw e;
  }
});
