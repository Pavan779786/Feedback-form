import type { Metadata } from "next";
import { getAnalytics, parseAnalyticsFilters } from "@/lib/analytics";
import { prisma } from "@/lib/prisma";
import { AnalyticsFootnote, AnalyticsView } from "@/components/admin/analytics-view";
import { AdminPageHeader } from "@/components/admin/shell";

export const metadata: Metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  const [data, courses, batches, forms] = await Promise.all([
    getAnalytics(parseAnalyticsFilters({})),
    prisma.course.findMany({ select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    prisma.batch.findMany({ select: { id: true, name: true, courseId: true }, orderBy: { name: "asc" } }),
    prisma.feedbackForm.findMany({ select: { id: true, title: true }, orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <div>
      <AdminPageHeader
        eyebrow="Intelligence"
        title="Analytics"
        description="Explore trends, participation, sentiment and question-level performance. Filter by period, course, batch or form to understand exactly what students are telling you."
      />
      <AnalyticsView initial={data} mode="analytics" options={{ courses, batches, forms }} />
      <div className="mt-5">
        <AnalyticsFootnote />
      </div>
    </div>
  );
}
