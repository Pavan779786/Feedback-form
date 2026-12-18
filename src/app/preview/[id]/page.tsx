import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getFormForBuilder } from "@/lib/forms";
import { FeedbackRunner, type RunnerFormMeta } from "@/components/student/feedback-runner";
import type { RunnerQuestion } from "@/lib/answers";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const form = await getFormForBuilder(id).catch(() => null);
  return { title: form ? `Preview - ${form.title}` : "Preview feedback form" };
}

export default async function PreviewFormPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getAdminSession();
  if (!session) redirect(`/admin/login?next=${encodeURIComponent(`/preview/${id}`)}`);

  const form = await getFormForBuilder(id);
  if (!form) notFound();

  const questions: RunnerQuestion[] = form.questions.map((q) => ({
    id: q.id,
    type: q.type,
    title: q.title,
    description: q.description,
    required: q.required,
    order: q.order,
    maxRating: q.maxRating,
    scaleMin: q.scaleMin,
    scaleMax: q.scaleMax,
    minLabel: q.minLabel,
    maxLabel: q.maxLabel,
    logic: q.logic,
    options: q.options.map((o) => ({ id: o.id, label: o.label, order: o.order })),
  }));

  const meta: RunnerFormMeta = {
    id: form.id,
    title: form.title,
    description: form.description,
    theme: form.theme,
    estimatedMinutes: form.estimatedMinutes,
    anonymous: form.isAnonymous,
    deadline: form.deadline,
    welcomeTitle: form.welcomeTitle,
    welcomeMessage: form.welcomeMessage,
    thankYouTitle: form.thankYouTitle,
    thankYouMessage: form.thankYouMessage,
  };

  return <FeedbackRunner form={meta} questions={questions} mode="preview" previewBackHref={`/admin/builder/${form.id}`} />;
}
