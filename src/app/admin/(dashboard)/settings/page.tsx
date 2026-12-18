import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SettingsClient, type AuditRow, type YearRow } from "@/components/admin/settings-client";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const [admin, years, logs, students, forms, responses] = await Promise.all([
    prisma.admin.findUnique({ where: { id: session.sub }, select: { id: true, name: true, email: true, role: true, createdAt: true } }),
    prisma.academicYear.findMany({
      include: { _count: { select: { courses: true, batches: true } } },
      orderBy: { startDate: "desc" },
    }),
    prisma.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.student.count(),
    prisma.feedbackForm.count(),
    prisma.feedbackSubmission.count(),
  ]);

  if (!admin) redirect("/admin/login");

  const initialYears: YearRow[] = years.map((y) => ({
    id: y.id,
    name: y.name,
    startDate: y.startDate.toISOString(),
    endDate: y.endDate.toISOString(),
    isActive: y.isActive,
    createdAt: y.createdAt.toISOString(),
    _count: y._count,
  }));

  const audit: AuditRow[] = logs.map((l) => ({
    id: l.id,
    actorType: l.actorType,
    actorName: l.actorName,
    action: l.action,
    entityType: l.entityType,
    entityId: l.entityId,
    meta: l.meta && typeof l.meta === "object" && !Array.isArray(l.meta) ? (l.meta as Record<string, unknown>) : null,
    createdAt: l.createdAt.toISOString(),
  }));

  return (
    <SettingsClient
      admin={{ id: admin.id, name: admin.name, email: admin.email, role: admin.role, createdAt: admin.createdAt.toISOString() }}
      initialYears={initialYears}
      logs={audit}
      counts={{ students, forms, responses }}
    />
  );
}
