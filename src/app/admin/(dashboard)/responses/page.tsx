import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { ResponsesClient } from "@/components/admin/responses-client";

export const metadata: Metadata = { title: "Responses" };
export const dynamic = "force-dynamic";

export default async function AdminResponsesPage({ searchParams }: { searchParams: Promise<{ formId?: string }> }) {
  const sp = await searchParams;
  const [forms, courses, batches, total, submitted, grouped] = await Promise.all([
    prisma.feedbackForm.findMany({ select: { id: true, title: true }, orderBy: { createdAt: "desc" } }),
    prisma.course.findMany({ select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    prisma.batch.findMany({ select: { id: true, name: true, courseId: true }, orderBy: { name: "asc" } }),
    prisma.feedbackSubmission.count(),
    prisma.feedbackSubmission.count({ where: { status: "SUBMITTED" } }),
    prisma.feedbackSubmission.aggregate({ where: { status: "SUBMITTED", averageRating: { not: null } }, _avg: { averageRating: true } }),
  ]);

  return (
    <ResponsesClient
      forms={forms}
      courses={courses}
      batches={batches}
      overview={{
        total,
        submitted,
        inProgress: total - submitted,
        avgRating: grouped._avg.averageRating !== null ? Math.round(grouped._avg.averageRating * 100) / 100 : null,
      }}
      initialFormId={typeof sp.formId === "string" ? sp.formId : ""}
    />
  );
}
