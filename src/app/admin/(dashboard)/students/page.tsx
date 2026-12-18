import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { StudentsClient } from "@/components/admin/students-client";

export const metadata: Metadata = { title: "Students" };
export const dynamic = "force-dynamic";

export default async function AdminStudentsPage({ searchParams }: { searchParams: Promise<{ courseId?: string; batchId?: string }> }) {
  const sp = await searchParams;
  const [courses, batches, total, active, inactive, submissions] = await Promise.all([
    prisma.course.findMany({ select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    prisma.batch.findMany({
      select: { id: true, name: true, courseId: true, course: { select: { code: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.student.count(),
    prisma.student.count({ where: { isActive: true } }),
    prisma.student.count({ where: { isActive: false } }),
    prisma.feedbackSubmission.count({ where: { status: "SUBMITTED" } }),
  ]);

  return (
    <StudentsClient
      courses={courses}
      batches={batches.map((b) => ({ id: b.id, name: b.name, courseId: b.courseId, courseCode: b.course.code }))}
      overview={{ total, active, inactive, submissions }}
      initialCourseId={typeof sp.courseId === "string" ? sp.courseId : ""}
      initialBatchId={typeof sp.batchId === "string" ? sp.batchId : ""}
    />
  );
}
