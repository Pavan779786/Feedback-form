import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { matchesForm } from "./audience";
import { formPhase } from "./constants";
import type { StudentListItem } from "./types";

export type StudentListParams = {
  search?: string;
  courseId?: string;
  batchId?: string;
  status?: "all" | "active" | "inactive";
  page?: number;
  pageSize?: number;
  sort?: "name" | "recent" | "roll";
};

export async function listStudents(params: StudentListParams = {}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 10));
  const search = params.search?.trim();

  const where: Prisma.StudentWhereInput = {
    ...(params.courseId ? { courseId: params.courseId } : {}),
    ...(params.batchId ? { batchId: params.batchId } : {}),
    ...(params.status === "active" ? { isActive: true } : params.status === "inactive" ? { isActive: false } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { rollNumber: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const orderBy: Prisma.StudentOrderByWithRelationInput[] =
    params.sort === "name"
      ? [{ name: "asc" }]
      : params.sort === "roll"
        ? [{ rollNumber: "asc" }]
        : [{ createdAt: "desc" }, { name: "asc" }];

  const [total, students, liveForms] = await Promise.all([
    prisma.student.count({ where }),
    prisma.student.findMany({
      where,
      include: {
        course: { select: { name: true, code: true } },
        batch: { select: { name: true } },
        submissions: { select: { id: true, formId: true, status: true, averageRating: true, submittedAt: true } },
      },
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.feedbackForm.findMany({
      where: { status: "PUBLISHED" },
      select: { id: true, status: true, startAt: true, deadline: true, targetType: true, formBatches: { select: { batchId: true } }, formCourses: { select: { courseId: true } } },
    }),
  ]);

  const liveIds = new Set(liveForms.filter((f) => formPhase(f) === "live").map((f) => f.id));
  const liveAudienceForms = liveForms.filter((f) => liveIds.has(f.id));

  const rows: StudentListItem[] = students.map((s) => {
    const submitted = s.submissions.filter((x) => x.status === "SUBMITTED");
    const ratings = submitted.map((x) => x.averageRating).filter((v): v is number => v !== null);
    const submittedLive = new Set(submitted.filter((x) => liveIds.has(x.formId)).map((x) => x.formId));
    const expectedLive = liveAudienceForms.filter((f) => matchesForm(s, f)).length;
    return {
      id: s.id,
      name: s.name,
      email: s.email,
      rollNumber: s.rollNumber,
      phone: s.phone,
      isActive: s.isActive,
      courseId: s.courseId,
      batchId: s.batchId,
      courseName: s.course?.name ?? null,
      courseCode: s.course?.code ?? null,
      batchName: s.batch?.name ?? null,
      lastLoginAt: s.lastLoginAt ? s.lastLoginAt.toISOString() : null,
      createdAt: s.createdAt.toISOString(),
      submissions: submitted.length,
      pending: Math.max(0, expectedLive - submittedLive.size),
      avgRating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 100) / 100 : null,
    };
  });

  return { rows, total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getStudentDetail(id: string) {
  const student = await prisma.student.findUnique({
    where: { id },
    include: {
      course: { select: { id: true, name: true, code: true, facultyName: true } },
      batch: { select: { id: true, name: true } },
      submissions: {
        include: {
          form: { select: { id: true, title: true, theme: true, isAnonymous: true, deadline: true, status: true, targetType: true, formBatches: { select: { batchId: true } }, formCourses: { select: { courseId: true } } } },
          _count: { select: { answers: true } },
        },
        orderBy: { startedAt: "desc" },
      },
    },
  });
  if (!student) return null;

  const liveForms = await prisma.feedbackForm.findMany({
    where: { status: "PUBLISHED" },
    include: { formBatches: { select: { batchId: true } }, formCourses: { select: { courseId: true } } },
  });
  const submittedFormIds = new Set(student.submissions.filter((s) => s.status === "SUBMITTED").map((s) => s.formId));
  const pending = liveForms
    .filter((f) => formPhase(f) === "live" && !submittedFormIds.has(f.id) && matchesForm(student, f))
    .map((f) => ({ id: f.id, title: f.title, deadline: f.deadline ? f.deadline.toISOString() : null, theme: f.theme, anonymous: f.isAnonymous }));

  const submitted = student.submissions.filter((s) => s.status === "SUBMITTED");
  const ratings = submitted.map((s) => s.averageRating).filter((v): v is number => v !== null);

  return {
    id: student.id,
    name: student.name,
    email: student.email,
    rollNumber: student.rollNumber,
    phone: student.phone,
    isActive: student.isActive,
    courseId: student.courseId,
    batchId: student.batchId,
    courseName: student.course?.name ?? null,
    courseCode: student.course?.code ?? null,
    batchName: student.batch?.name ?? null,
    lastLoginAt: student.lastLoginAt ? student.lastLoginAt.toISOString() : null,
    createdAt: student.createdAt.toISOString(),
    stats: {
      submitted: submitted.length,
      pending: pending.length,
      averageRating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 100) / 100 : null,
    },
    history: student.submissions.map((s) => ({
      id: s.id,
      formId: s.formId,
      formTitle: s.form.title,
      theme: s.form.theme,
      anonymous: s.form.isAnonymous,
      status: s.status,
      startedAt: s.startedAt.toISOString(),
      submittedAt: s.submittedAt ? s.submittedAt.toISOString() : null,
      averageRating: s.averageRating,
      answersCount: s._count.answers,
    })),
    pending,
  };
}
