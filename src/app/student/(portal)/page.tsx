import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  Inbox,
  ListChecks,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Timer,
  Trophy,
  UserRound,
} from "lucide-react";
import { getStudentSession } from "@/lib/auth";
import { getStudentAssignments, type StudentFormItem } from "@/lib/student";
import { getTheme } from "@/lib/constants";
import { EmptyState } from "@/components/ui/misc";
import { cn, daysUntil, formatDate, formatDateTime, formatRating, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "My Dashboard" };
export const dynamic = "force-dynamic";

/* ------------------------------- Pending card ------------------------------ */

function PendingCard({ item, index }: { item: StudentFormItem; index: number }) {
  const theme = getTheme(item.theme);
  const sub = item.submission;
  const started = sub?.status === "IN_PROGRESS";
  const days = daysUntil(item.deadline);
  const urgent = days !== null && days <= 2;
  const contentQuestions = Math.max(1, item.questionCount);
  const answered = Math.min(contentQuestions, sub?.answeredCount ?? 0);
  const pct = started ? Math.round((answered / contentQuestions) * 100) : 0;

  return (
    <article
      className="glass gradient-ring group relative flex flex-col overflow-hidden rounded-3xl transition-transform duration-300 hover:-translate-y-0.5"
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className="h-1.5 w-full shrink-0" style={{ background: theme.gradient }} />
      <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full opacity-40 blur-3xl transition-opacity duration-300 group-hover:opacity-70" style={{ background: theme.from }} />
      <div className="relative flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          {started ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
              <RotateCcw className="h-3 w-3" /> In progress
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-violet-200">
              <Sparkles className="h-3 w-3" /> Waiting for you
            </span>
          )}
          {item.anonymous ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
              <Lock className="h-3 w-3" /> Anonymous
            </span>
          ) : null}
          {urgent ? (
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-rose-400/25 bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200">
              <Flame className="h-3 w-3" /> {days !== null && days <= 0 ? "Due today" : `${days}d left`}
            </span>
          ) : null}
        </div>

        <div className="mt-4 flex items-start gap-3.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white shadow-lg" style={{ background: theme.gradient, boxShadow: `0 14px 34px -12px ${theme.glow}` }}>
            <FileText className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-[17px] font-semibold leading-snug tracking-tight text-white sm:text-lg">{item.title}</h3>
            <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-slate-400">
              {item.description || "Share your honest experience - it takes just a few minutes and helps improve what comes next."}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          <span className="chip"><ListChecks className="h-3 w-3 text-violet-300" /> {item.questionCount} question{item.questionCount === 1 ? "" : "s"}</span>
          <span className="chip"><Timer className="h-3 w-3 text-sky-300" /> ~{item.estimatedMinutes} min</span>
          <span className="chip">
            <CalendarClock className={cn("h-3 w-3", urgent ? "text-rose-300" : "text-amber-300")} />
            {item.deadline ? `Due ${formatDateTime(item.deadline)}` : "No deadline"}
          </span>
        </div>

        {started ? (
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
              <span className="text-slate-500">Saved progress · {sub?.savedAt ? timeAgo(sub.savedAt) : "recently"}</span>
              <span className="font-semibold text-slate-200">{answered} of {contentQuestions} answered</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
              <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.max(4, pct)}%`, background: theme.gradient }} />
            </div>
          </div>
        ) : null}

        <div className="mt-5 flex items-center gap-2.5 border-t border-white/[0.06] pt-4">
          <Link
            href={`/student/feedback/${item.formId}`}
            className="btn btn-primary group/btn flex-1 py-3 text-[14px]"
            style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})`, boxShadow: `0 18px 40px -16px ${theme.glow}` }}
          >
            {started ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {started ? "Resume feedback" : "Start feedback"}
            <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

/* ------------------------------ Compact row item --------------------------- */

function UpcomingRow({ item }: { item: StudentFormItem }) {
  const theme = getTheme(item.theme);
  const opensIn = item.startAt ? daysUntil(item.startAt) : null;
  return (
    <li className="flex items-start gap-3.5 px-5 py-4">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border text-white" style={{ borderColor: `${theme.accent}33`, background: `${theme.from}22`, color: theme.accent }}>
        <Clock className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-medium text-slate-100">{item.title}</p>
        <p className="mt-0.5 text-[11.5px] text-slate-500">
          Opens {item.startAt ? formatDateTime(item.startAt) : "soon"}
          {opensIn !== null && opensIn > 1 ? ` · in ${opensIn} days` : opensIn === 1 ? " · tomorrow" : ""}
        </p>
      </div>
      <span className="shrink-0 rounded-full border border-sky-400/20 bg-sky-500/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-sky-200">Scheduled</span>
    </li>
  );
}

function CompletedRow({ item }: { item: StudentFormItem }) {
  const theme = getTheme(item.theme);
  const sub = item.submission;
  return (
    <li className="flex items-start gap-3.5 px-5 py-4">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-emerald-400/20 bg-emerald-500/10 text-emerald-300">
        <CheckCircle2 className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-medium text-slate-100">{item.title}</p>
        <p className="mt-0.5 text-[11.5px] text-slate-500">
          Submitted {sub?.submittedAt ? formatDateTime(sub.submittedAt) : "-"}
        </p>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/20 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200" title="Your average rating on this form">
        <Star className="h-3 w-3 fill-amber-300 text-amber-300" /> {formatRating(sub?.avgRating, 1)}
      </span>
      <span className="hidden h-2 w-2 shrink-0 rounded-full sm:block" style={{ background: theme.accent }} />
    </li>
  );
}

/* ---------------------------------- Page ----------------------------------- */

export default async function StudentDashboardPage() {
  const session = await getStudentSession();
  if (!session) redirect("/login?next=/student");
  const data = await getStudentAssignments(session.sub);
  if (!data) redirect("/login");

  const { student, pending, upcoming, completed } = data;
  const firstName = student.name.split(" ")[0] || student.name;
  const ratings = completed.map((c) => c.submission?.avgRating).filter((v): v is number => v !== null && v !== undefined);
  const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;
  const inProgress = pending.filter((p) => p.submission?.status === "IN_PROGRESS").length;

  const stats = [
    { label: "Pending feedback", value: pending.length, hint: inProgress ? `${inProgress} in progress` : "Nothing in progress", icon: Inbox, tone: "text-violet-200 border-violet-300/20 bg-violet-500/10" },
    { label: "Completed", value: completed.length, hint: "Submitted responses", icon: CheckCircle2, tone: "text-emerald-200 border-emerald-300/20 bg-emerald-500/10" },
    { label: "Upcoming", value: upcoming.length, hint: "Scheduled to open", icon: CalendarClock, tone: "text-sky-200 border-sky-300/20 bg-sky-500/10" },
    { label: "Avg rating given", value: avgRating !== null ? avgRating.toFixed(2) : "-", hint: avgRating !== null ? "Across your submissions" : "Submit to see", icon: Star, tone: "text-amber-200 border-amber-300/20 bg-amber-500/10" },
  ];

  const topPending = pending[0];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="glass-strong gradient-ring relative overflow-hidden rounded-[30px] p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-violet-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-violet-200/90">
              <Sparkles className="h-3 w-3" /> {student.course ? `${student.course.code} · ${student.batch?.name ?? "Student"}` : "Student portal"}
            </span>
            <h2 className="mt-4 text-balance font-display text-3xl font-semibold tracking-tight text-white sm:text-[2.15rem] sm:leading-[1.1]">
              Welcome back, <span className="text-gradient">{firstName}</span>.
            </h2>
            <p className="mt-3 text-[14.5px] leading-relaxed text-slate-400">
              {pending.length > 0
                ? `You have ${pending.length} feedback form${pending.length === 1 ? "" : "s"} waiting for your voice${upcoming.length ? ` and ${upcoming.length} more opening soon` : ""}. It only takes a few minutes and shapes real decisions.`
                : upcoming.length > 0
                  ? "You're all caught up for now. New feedback forms you're eligible for will appear here as soon as they open."
                  : "You're all caught up - there is nothing pending right now. Thanks for making your voice count."}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              {topPending ? (
                <Link
                  href={`/student/feedback/${topPending.formId}`}
                  className="btn btn-primary group px-6 py-3"
                  style={{
                    background: `linear-gradient(135deg, ${getTheme(topPending.theme).from}, ${getTheme(topPending.theme).to})`,
                    boxShadow: `0 20px 46px -18px ${getTheme(topPending.theme).glow}`,
                  }}
                >
                  {topPending.submission?.status === "IN_PROGRESS" ? "Resume where you left off" : "Start your next feedback"}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              ) : null}
              <Link href="/student/history" className="btn btn-ghost px-5 py-3">
                <Trophy className="h-4 w-4 text-amber-300" /> View my history
              </Link>
              <Link href="/student/profile" className="btn btn-ghost px-5 py-3">
                <UserRound className="h-4 w-4 text-violet-300" /> Profile
              </Link>
            </div>
          </div>

          <div className="grid shrink-0 grid-cols-2 gap-2.5 sm:gap-3">
            {stats.map((s) => (
              <div key={s.label} className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
                <span className={cn("inline-flex h-8 w-8 items-center justify-center rounded-xl border", s.tone)}>
                  <s.icon className="h-4 w-4" />
                </span>
                <p className="mt-3 font-display text-2xl font-bold leading-none tracking-tight text-white tabular">{s.value}</p>
                <p className="mt-1.5 text-[12px] font-medium text-slate-300">{s.label}</p>
                <p className="mt-0.5 text-[10.5px] text-slate-500">{s.hint}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pending */}
      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight text-white sm:text-2xl">
              <Inbox className="h-5 w-5 text-violet-300" /> Pending feedback
            </h2>
            <p className="mt-1 text-[13px] text-slate-400">Forms that are open now and assigned to you. Answers autosave as you go, so you can pause anytime.</p>
          </div>
          {pending.length > 0 ? (
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11.5px] font-medium text-slate-300">
              {pending.length} open form{pending.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>

        {pending.length === 0 ? (
          <div className="glass rounded-3xl">
            <EmptyState
              icon={CheckCircle2}
              title="Nothing pending - you're all caught up"
              description="When a new feedback form opens for your course or batch, it will appear here and you'll get a notification in your portal."
              action={
                <Link href="/student/history" className="btn btn-ghost">
                  View past submissions <ArrowRight className="h-4 w-4" />
                </Link>
              }
            />
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {pending.map((item, i) => (
              <PendingCard key={item.formId} item={item} index={i} />
            ))}
          </div>
        )}
      </section>

      {/* Upcoming + completed */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="glass overflow-hidden rounded-3xl">
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
            <h3 className="flex items-center gap-2 font-display text-[15px] font-semibold text-white">
              <CalendarClock className="h-4 w-4 text-sky-300" /> Upcoming feedback
            </h3>
            <span className="text-[11.5px] text-slate-500">{upcoming.length} scheduled</span>
          </div>
          {upcoming.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <span className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-slate-400">
                <BellRing className="h-5 w-5" />
              </span>
              <p className="mt-3 text-[13.5px] font-medium text-slate-200">No scheduled forms</p>
              <p className="mt-1 max-w-xs text-[12.5px] leading-relaxed text-slate-500">Feedback windows that haven't opened yet will show up here with their opening date.</p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.05]">
              {upcoming.map((item) => (
                <UpcomingRow key={item.formId} item={item} />
              ))}
            </ul>
          )}
        </section>

        <section className="glass overflow-hidden rounded-3xl">
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
            <h3 className="flex items-center gap-2 font-display text-[15px] font-semibold text-white">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" /> Recently completed
            </h3>
            <Link href="/student/history" className="inline-flex items-center gap-1 text-[11.5px] font-medium text-violet-300 hover:text-violet-200">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {completed.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <span className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-slate-400">
                <Trophy className="h-5 w-5" />
              </span>
              <p className="mt-3 text-[13.5px] font-medium text-slate-200">No submissions yet</p>
              <p className="mt-1 max-w-xs text-[12.5px] leading-relaxed text-slate-500">Once you submit a feedback form, it will be listed here with your rating summary.</p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.05]">
              {completed.slice(0, 5).map((item) => (
                <CompletedRow key={item.formId} item={item} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="flex items-start justify-center gap-2 px-4 text-center text-[11.5px] leading-relaxed text-slate-600">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Your responses are stored securely. Anonymous forms never attach your name to answers in responses, exports or analytics.
      </p>
    </div>
  );
}
