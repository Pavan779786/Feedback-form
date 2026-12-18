import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { StudentShell } from "@/components/student/student-shell";

export const dynamic = "force-dynamic";

export default async function StudentPortalLayout({ children }: { children: ReactNode }) {
  const session = await getStudentSession();
  if (!session) redirect("/login?next=/student");

  const student = await prisma.student.findUnique({
    where: { id: session.sub },
    select: {
      id: true,
      name: true,
      email: true,
      rollNumber: true,
      isActive: true,
      course: { select: { code: true, name: true } },
      batch: { select: { name: true } },
    },
  });
  if (!student || !student.isActive) redirect("/login");

  const unread = await prisma.notification.count({ where: { studentId: student.id, isRead: false } });

  return (
    <StudentShell
      student={{
        name: student.name,
        email: student.email,
        rollNumber: student.rollNumber,
        course: student.course ? `${student.course.code} · ${student.course.name}` : null,
        batch: student.batch?.name ?? null,
      }}
      unread={unread}
    >
      {children}
    </StudentShell>
  );
}
