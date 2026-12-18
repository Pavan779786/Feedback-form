import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { getStudentSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { matchesForm } from "@/lib/audience";
import { formPhase, getTheme } from "@/lib/constants";
import { getRunnerQuestions } from "@/lib/student";
import { toAnswerMap, type RunnerAnswer } from "@/lib/answers";
import { FeedbackRunner, type RunnerFormMeta } from "@/components/student/feedback-runner";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Feedback" };

function Unavailable({ themeKey, title, message, hint }: { themeKey?: string | null; title: string; message: string; hint?: string }) {
  const theme = getTheme(themeKey);
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#04050d] px-4 py-16 text-slate-100">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="orb left-[-10%] top-[-10%] h-[460px] w-[460px] animate-aurora" style={{ background: `${theme.from}33` }} />
        <div className="orb bottom-[-15%] right-[-8%] h-[420px] w-[420px] animate-aurora-slow" style={{ background: `${theme.to}2b` }} />
        <div className="bg-grid mask-fade-radial absolute inset-0 opacity-40" />
      </div>
      <div className="glass-strong gradient-ring relative w-full max-w-lg rounded-[30px] p-7 text-center sm:p-10">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-3xl text-white shadow-2xl" style={{ background: theme.gradient, boxShadow: `0 24px 60px -18px ${theme.glow}` }}>
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="mt-6 text-balance font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">{title}</h1>
        <p className="mx-auto mt-3 max-w-sm text-[14.5px] leading-relaxed text-slate-400">{message}</p>
        {hint ? <p className="mt-2 text-[12.5px] text-slate-500">{hint}</p> : null}
        <Link href="/student" className="btn btn-primary mt-7 px-6 py-3">
          <ArrowLeft className="h-4 w-4" /> Back to my dashboard
        </Link>
      </div>
    </div>
  );
}

export default async function StudentFeedbackRunnerPage({ params }: { params: Promise<{ formId: string }> }) {
  const { formId } = await params;
  const session = await getStudentSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(`/student/feedback/${formId}`)}`);

  const student = await prisma.student.findUnique({
    where: { id: session.sub },
    select: {
      id: true,
      name: true,
      isActive: true,
      courseId: true,
      batchId: true,
      course: { select: { name: true } },
      batch: { select: { name: true } },
    },
  });
  if (!student || !student.isActive) redirect("/login");

  const form = await prisma.feedbackForm.findUnique({
    where: { id: formId },
    include: { formBatches: { select: { batchId: true } }, formCourses: { select: { courseId: true } } },
  });
  if (!form || !matchesForm(student, form)) {
    return (
      <Unavailable
        title="This feedback form isn't assigned to you"
        message="The form may have been removed, or it is intended for a different course or batch. Head back to your dashboard to see everything waiting for your response."
      />
    );
  }

  const existing = await prisma.feedbackSubmission.findUnique({
    where: { formId_studentId: { formId, studentId: student.id } },
    include: { answers: true },
  });

  if (existing?.status === "SUBMITTED") redirect("/student/history");

  const phase = formPhase(form);
  const themeKey = form.theme;

  if (phase !== "live") {
    if (phase === "scheduled") {
      return (
        <Unavailable
          themeKey={themeKey}
          title="This feedback form isn't open yet"
          message={`It will open on ${formatDateTime(form.startAt)}. You'll find it under Upcoming on your dashboard, and we'll notify you when it's ready.`}
        />
      );
    }
    if (phase === "expired" && existing) {
      return (
        <Unavailable
          themeKey={themeKey}
          title="The deadline has passed"
          message={`This form closed on ${formatDateTime(form.deadline)}. Your saved progress can no longer be submitted.`}
          hint="Please reach out to your administrator if you think this is a mistake."
        />
      );
    }
    if (phase === "expired") {
      return <Unavailable themeKey={themeKey} title="This feedback window has closed" message={`The deadline was ${formatDateTime(form.deadline)}.`} />;
    }
    if (phase === "draft") {
      return <Unavailable themeKey={themeKey} title="This feedback form isn't published yet" message="Please check back later or look for a notification from your administrator." />;
    }
    return <Unavailable themeKey={themeKey} title="This feedback window is closed" message="Responses are no longer being accepted for this form. Thank you for checking in." />;
  }

  const questions = await getRunnerQuestions(formId);
  if (!questions.some((q) => q.type !== "SECTION")) {
    return (
      <Unavailable
        themeKey={themeKey}
        title="This form has no questions yet"
        message="Nothing to answer right now. Your administrator is still preparing this feedback form."
      />
    );
  }

  const initialAnswers = existing
    ? toAnswerMap(
        existing.answers.map(
          (a): RunnerAnswer => ({
            questionId: a.questionId,
            textValue: a.textValue,
            numberValue: a.numberValue,
            optionId: a.optionId,
            optionIds: a.optionIds,
          }),
        ),
      )
    : undefined;

  const meta: RunnerFormMeta = {
    id: form.id,
    title: form.title,
    description: form.description,
    theme: form.theme,
    estimatedMinutes: form.estimatedMinutes,
    anonymous: form.isAnonymous,
    deadline: form.deadline ? form.deadline.toISOString() : null,
    welcomeTitle: form.welcomeTitle,
    welcomeMessage: form.welcomeMessage,
    thankYouTitle: form.thankYouTitle,
    thankYouMessage: form.thankYouMessage,
  };

  return (
    <FeedbackRunner
      form={meta}
      questions={questions}
      mode="live"
      initialAnswers={initialAnswers}
      studentName={form.isAnonymous ? null : student.name}
    />
  );
}
