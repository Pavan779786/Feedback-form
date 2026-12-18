import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { History } from "lucide-react";
import { getStudentSession } from "@/lib/auth";
import { getStudentAssignments } from "@/lib/student";
import { HistoryClient, type HistoryItem } from "@/components/student/history-client";

export const metadata: Metadata = { title: "Feedback History" };
export const dynamic = "force-dynamic";

export default async function StudentHistoryPage() {
  const session = await getStudentSession();
  if (!session) redirect("/login?next=/student/history");
  const data = await getStudentAssignments(session.sub);
  if (!data) redirect("/login");

  const items: HistoryItem[] = data.completed.map((f) => ({
    formId: f.formId,
    title: f.title,
    description: f.description,
    theme: f.theme,
    anonymous: f.anonymous,
    estimatedMinutes: f.estimatedMinutes,
    questionCount: f.questionCount,
    submittedAt: f.submission?.submittedAt ?? null,
    avgRating: f.submission?.avgRating ?? null,
    answeredCount: f.submission?.answeredCount ?? 0,
  }));

  return (
    <div>
      <div className="mb-6">
        <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.035] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-violet-200/90">
          <History className="h-3 w-3" /> Your archive
        </span>
        <h2 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-[28px]">Feedback History</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
          Every feedback form you have submitted, in one place. Review the titles, when you submitted them and the average rating your answers produced. Submitted responses are final and cannot be edited.
        </p>
      </div>
      <HistoryClient items={items} />
    </div>
  );
}
