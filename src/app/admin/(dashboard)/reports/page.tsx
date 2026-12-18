import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { ReportsClient, type ExportLog } from "@/components/admin/reports-client";

export const metadata: Metadata = { title: "Reports & Exports" };
export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const [forms, courses, batches, logs] = await Promise.all([
    prisma.feedbackForm.findMany({ select: { id: true, title: true }, orderBy: { createdAt: "desc" } }),
    prisma.course.findMany({ select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    prisma.batch.findMany({ select: { id: true, name: true, courseId: true }, orderBy: { name: "asc" } }),
    prisma.activityLog.findMany({
      where: { action: { in: ["Exported feedback data", "Exported analytics report"] } },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);

  const recentExports: ExportLog[] = logs.map((l) => ({
    id: l.id,
    actorName: l.actorName,
    action: l.action,
    createdAt: l.createdAt.toISOString(),
    meta: (l.meta ?? {}) as ExportLog["meta"],
  }));

  return <ReportsClient forms={forms} courses={courses} batches={batches} recentExports={recentExports} />;
}
