import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { BatchesClient, type BatchRow } from "@/components/admin/batches-client";

export const metadata: Metadata = { title: "Batches" };
export const dynamic = "force-dynamic";

export default async function AdminBatchesPage({ searchParams }: { searchParams: Promise<{ courseId?: string }> }) {
  const sp = await searchParams;
  const [batches, courses, years] = await Promise.all([
    prisma.batch.findMany({
      include: {
        course: { select: { id: true, name: true, code: true } },
        academicYear: { select: { id: true, name: true } },
        _count: { select: { students: true } },
      },
      orderBy: [{ course: { name: "asc" } }, { name: "asc" }],
    }),
    prisma.course.findMany({ select: { id: true, name: true, code: true, academicYearId: true }, orderBy: { name: "asc" } }),
    prisma.academicYear.findMany({ select: { id: true, name: true, isActive: true }, orderBy: { startDate: "desc" } }),
  ]);

  const initialBatches: BatchRow[] = batches.map((b) => ({
    id: b.id,
    name: b.name,
    code: b.code,
    year: b.year,
    courseId: b.courseId,
    academicYearId: b.academicYearId,
    course: b.course,
    academicYear: b.academicYear,
    _count: b._count,
  }));

  return (
    <BatchesClient
      initialBatches={initialBatches}
      courses={courses}
      years={years}
      initialCourseId={typeof sp.courseId === "string" ? sp.courseId : ""}
    />
  );
}
