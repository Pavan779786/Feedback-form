import type { Prisma, TargetType } from "@prisma/client";
import { prisma } from "./prisma";

export type FormTargetShape = {
  id?: string;
  targetType: TargetType | string;
  formBatches?: { batchId: string }[];
  formCourses?: { courseId: string }[];
};

export type StudentShape = {
  id: string;
  isActive: boolean;
  courseId: string | null;
  batchId: string | null;
};

export const formTargetSelect = {
  id: true,
  title: true,
  targetType: true,
  formBatches: { select: { batchId: true } },
  formCourses: { select: { courseId: true } },
} satisfies Prisma.FeedbackFormSelect;

export function matchesForm(student: Pick<StudentShape, "isActive" | "courseId" | "batchId">, form: FormTargetShape) {
  if (!student.isActive) return false;
  if (form.targetType === "ALL") return true;
  if (form.targetType === "BATCH") {
    return !!student.batchId && (form.formBatches ?? []).some((b) => b.batchId === student.batchId);
  }
  if (form.targetType === "COURSE") {
    return !!student.courseId && (form.formCourses ?? []).some((c) => c.courseId === student.courseId);
  }
  return false;
}

export async function getStudentsForAudience(options?: { courseId?: string; batchId?: string }) {
  return prisma.student.findMany({
    where: {
      isActive: true,
      ...(options?.courseId ? { courseId: options.courseId } : {}),
      ...(options?.batchId ? { batchId: options.batchId } : {}),
    },
    select: { id: true, isActive: true, courseId: true, batchId: true },
  });
}

/** Returns ids of active students who are part of a form's audience. */
export async function getAudienceStudentIds(form: FormTargetShape, students?: StudentShape[]) {
  const list = students ?? (await getStudentsForAudience());
  return list.filter((s) => matchesForm(s, form)).map((s) => s.id);
}

export function describeTarget(form: {
  targetType: string;
  formBatches?: { batch: { name: string } }[];
  formCourses?: { course: { name: string; code: string } }[];
}) {
  if (form.targetType === "ALL") return "All active students";
  if (form.targetType === "BATCH") {
    const names = (form.formBatches ?? []).map((b) => b.batch.name);
    return names.length ? names.join(", ") : "No batches selected";
  }
  if (form.targetType === "COURSE") {
    const names = (form.formCourses ?? []).map((c) => c.course.code || c.course.name);
    return names.length ? names.join(", ") : "No courses selected";
  }
  return "—";
}
