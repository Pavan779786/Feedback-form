import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { CoursesClient, type CourseRow, type YearOpt } from "@/components/admin/courses-client";

export const metadata: Metadata = { title: "Courses" };
export const dynamic = "force-dynamic";

export default async function AdminCoursesPage() {
  const [courses, years] = await Promise.all([
    prisma.course.findMany({
      include: {
        academicYear: { select: { id: true, name: true } },
        _count: { select: { batches: true, students: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.academicYear.findMany({ select: { id: true, name: true, isActive: true }, orderBy: { startDate: "desc" } }),
  ]);

  const initialCourses: CourseRow[] = courses.map((c) => ({
    id: c.id,
    name: c.name,
    code: c.code,
    department: c.department,
    facultyName: c.facultyName,
    description: c.description,
    academicYearId: c.academicYearId,
    academicYear: c.academicYear,
    createdAt: c.createdAt.toISOString(),
    _count: c._count,
  }));
  const yearOpts: YearOpt[] = years.map((y) => ({ id: y.id, name: y.name, isActive: y.isActive }));

  return <CoursesClient initialCourses={initialCourses} years={yearOpts} />;
}
