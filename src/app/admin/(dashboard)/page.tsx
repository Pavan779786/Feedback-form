import type { Metadata } from "next";
import { getAnalytics, parseAnalyticsFilters } from "@/lib/analytics";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AnalyticsView } from "@/components/admin/analytics-view";
import { AdminPageHeader } from "@/components/admin/shell";

export const metadata: Metadata = { title: "Overview" };
export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [data, session] = await Promise.all([getAnalytics(parseAnalyticsFilters({})), getAdminSession()]);
  const firstName = session?.name?.split(" ")[0] ?? "Administrator";

  return (
    <div>
      <AdminPageHeader
        eyebrow="Dashboard"
        icon={undefined}
        title={`Welcome back, ${firstName}`}
        description="A live snapshot of student feedback across your institution. Every metric below is aggregated from PostgreSQL in real time — filter the period to explore further."
      />
      <AnalyticsView initial={data} mode="overview" />
    </div>
  );
}
