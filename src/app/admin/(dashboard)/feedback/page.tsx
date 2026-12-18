import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getFormList } from "@/lib/forms";
import { FeedbackClient } from "@/components/admin/feedback-client";

export const metadata: Metadata = { title: "Feedback Management" };
export const dynamic = "force-dynamic";

export default async function AdminFeedbackPage() {
  const [forms, courses, batches] = await Promise.all([
    getFormList(),
    prisma.course.findMany({ select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    prisma.batch.findMany({
      select: { id: true, name: true, courseId: true, course: { select: { name: true, code: true } } },
      orderBy: { name: "asc" },
    }),
  ]);
  return (
    <FeedbackClient
      initialForms={forms}
      courses={courses}
      batches={batches.map((b) => ({ id: b.id, name: b.name, courseId: b.courseId, courseName: b.course.code }))}
    />
  );
}
