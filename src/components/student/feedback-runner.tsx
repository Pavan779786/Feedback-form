"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Flag,
  ListChecks,
  Lock,
  Pencil,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Timer,
  X,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { QuestionInput } from "@/components/runner/question-input";
import { useToast } from "@/components/providers/toast-provider";
import { answerError, averageFromAnswers, countAnswered, getVisibleQuestions, validateAll, type RunnerAnswer, type RunnerQuestion } from "@/lib/answers";
import type { AnswerValue } from "@/lib/logic";
import { isAnswerFilled } from "@/lib/logic";
import { getTheme, ratingMax } from "@/lib/constants";
import { ApiRequestError, api } from "@/lib/client";
import { cn, formatDate, formatDateTime } from "@/lib/utils";

export type RunnerFormMeta = {
  id: string;
  title: string;
  description: string | null;
  theme: string;
  estimatedMinutes: number;
  anonymous: boolean;
  deadline: string | null;
  welcomeTitle: string | null;
  welcomeMessage: string | null;
  thankYouTitle: string | null;
  thankYouMessage: string | null;
};

type Stage = "welcome" | "questions" | "review" | "success";
type SaveState = "idle" | "saving" | "saved" | "error";

function toRunnerAnswers(map: Record<string, AnswerValue>): RunnerAnswer[] {
  return Object.entries(map).map(([questionId, a]) => ({
    questionId,
    textValue: a.textValue ?? null,
    numberValue: typeof a.numberValue === "number" && !Number.isNaN(a.numberValue) ? a.numberValue : null,
    optionId: a.optionId ?? null,
    optionIds: a.optionIds ?? [],
  }));
}

function formatRunnerAnswer(q: RunnerQuestion, a: AnswerValue | undefined): string {
  if (!a || !isAnswerFilled(q, a)) return "Not answered";
  switch (q.type) {
    case "SINGLE_CHOICE":
    case "DROPDOWN":
      return q.options.find((o) => o.id === a.optionId)?.label ?? "Not answered";
    case "MULTIPLE_CHOICE":
    case "MULTIPLE_SELECT": {
      const labels = (a.optionIds ?? []).map((id) => q.options.find((o) => o.id === id)?.label).filter(Boolean);
      return labels.length ? labels.join(", ") : "Not answered";
    }
    case "YES_NO":
      return a.textValue === "YES" ? "Yes" : a.textValue === "NO" ? "No" : "Not answered";
    case "STAR_RATING":
      return typeof a.numberValue === "number" ? `${a.numberValue} / ${Math.min(10, ratingMax(q.type, q) || 5)}` : "Not answered";
    case "NPS":
    case "NUMERIC_RATING":
      return typeof a.numberValue === "number" ? `${a.numberValue} / ${q.scaleMax ?? 10}` : "Not answered";
    case "LINEAR_SCALE": {
      if (typeof a.numberValue !== "number") return "Not answered";
      const label = a.numberValue <= ((q.scaleMin ?? 1) + (q.scaleMax ?? 5)) / 2 ? q.minLabel : q.maxLabel;
      return `${a.numberValue} / ${q.scaleMax ?? 5}${label ? ` · ${label}` : ""}`;
    }
    case "TEXT":
    case "LONG_TEXT":
      return a.textValue?.trim() ? a.textValue : "Not answered";
    default:
      return "Not answered";
  }
}

/* --------------------------------- Confetti -------------------------------- */

const CONFETTI_COLORS = ["#a78bfa", "#22d3ee", "#fbbf24", "#34d399", "#fb7185", "#f472b6", "#60a5fa", "#ffffff"];

function seeded(i: number) {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function Confetti() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {Array.from({ length: 72 }, (_, i) => {
        const r1 = seeded(i + 1);
        const r2 = seeded(i + 101);
        const r3 = seeded(i + 211);
        const left = 4 + r1 * 92;
        const delay = r2 * 0.7;
        const duration = 2.6 + r3 * 1.8;
        const drift = (r3 - 0.5) * 220;
        const size = 6 + r2 * 6;
        const rotate = (r1 > 0.5 ? 1 : -1) * (360 + r3 * 720);
        return (
          <motion.span
            key={i}
            initial={{ y: "-8vh", x: 0, opacity: 0, rotate: 0 }}
            animate={{ y: "108vh", x: drift, opacity: [0, 1, 1, 0.9, 0], rotate }}
            transition={{ duration, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute top-0 block"
            style={{
              left: `${left}%`,
              width: size,
              height: i % 3 === 0 ? size : size * 1.8,
              borderRadius: i % 4 === 0 ? "999px" : "2px",
              background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
              boxShadow: `0 0 12px ${CONFETTI_COLORS[i % CONFETTI_COLORS.length]}66`,
            }}
          />
        );
      })}
    </div>
  );
}

/* --------------------------------- Runner --------------------------------- */

export function FeedbackRunner({
  form,
  questions,
  mode = "live",
  initialAnswers,
  studentName,
  onExit,
  previewBackHref,
}: {
  form: RunnerFormMeta;
  questions: RunnerQuestion[];
  mode?: "live" | "preview";
  initialAnswers?: Record<string, AnswerValue>;
  studentName?: string | null;
  onExit?: () => void;
  previewBackHref?: string;
}) {
  const theme = getTheme(form.theme);
  const router = useRouter();
  const toast = useToast();
  const reduce = useReducedMotion();
  const preview = mode === "preview";

  const [answers, setAnswers] = useState<Record<string, AnswerValue>>(() => initialAnswers ?? {});
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const initialHadProgress = useMemo(() => {
    const map = initialAnswers ?? {};
    return questions.some((q) => q.type !== "SECTION" && isAnswerFilled(q, map[q.id]));
  }, [initialAnswers, questions]);

  const [stage, setStage] = useState<Stage>("welcome");
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [subId, setSubId] = useState<string | null>(null);
  const subIdRef = useRef<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<{ averageRating: number | null; timeSpentSecs: number } | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const visible = useMemo(() => getVisibleQuestions(questions, answers), [questions, answers]);
  const safeStep = Math.min(step, Math.max(0, visible.length - 1));
  const current: RunnerQuestion | undefined = visible[safeStep];

  const counts = useMemo(() => countAnswered(questions, answers), [questions, answers]);
  const progress = counts.total > 0 ? counts.answered / counts.total : 0;

  // Keep the step inside range when conditional logic hides trailing questions.
  useEffect(() => {
    if (step > Math.max(0, visible.length - 1)) setStep(Math.max(0, visible.length - 1));
  }, [step, visible.length]);

  // Scroll the reading pane to the top whenever the visible screen changes.
  useEffect(() => {
    if (stage === "questions" || stage === "review" || stage === "success") {
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    }
  }, [stage, safeStep, reduce]);

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  /* -------------------------------- Autosave ------------------------------- */

  const persistNow = useCallback(async () => {
    if (preview || !subIdRef.current) return;
    setSaveState("saving");
    try {
      await api(`/api/student/submissions/${subIdRef.current}`, {
        method: "PATCH",
        body: { answers: toRunnerAnswers(answersRef.current) },
      });
      setSaveState("saved");
      setSavedAt(new Date().toISOString());
    } catch (e) {
      const err = e as ApiRequestError;
      if (err.status === 409) {
        toast.info("Already submitted", err.message);
        router.replace("/student/history");
        return;
      }
      setSaveState("error");
    }
  }, [preview, router, toast]);

  const scheduleSave = useCallback(() => {
    if (preview || !subIdRef.current) return;
    setSaveState("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void persistNow();
    }, 850);
  }, [persistNow, preview]);

  /* ------------------------------- Navigation ------------------------------ */

  const firstUnansweredIndex = useCallback(
    (list: RunnerQuestion[], map: Record<string, AnswerValue>) => {
      const i = list.findIndex((q) => q.type !== "SECTION" && !isAnswerFilled(q, map[q.id]));
      return i >= 0 ? i : 0;
    },
    [],
  );

  const start = async () => {
    setStartError(null);
    if (preview) {
      startedAtRef.current = Date.now();
      setDirection(1);
      setStep(firstUnansweredIndex(visible, answersRef.current));
      setStage("questions");
      return;
    }
    setStarting(true);
    try {
      const res = await api<{ submissionId: string; resumed: boolean }>(`/api/student/forms/${form.id}/start`, { method: "POST" });
      subIdRef.current = res.submissionId;
      setSubId(res.submissionId);
      startedAtRef.current = Date.now();
      const list = getVisibleQuestions(questions, answersRef.current);
      setDirection(1);
      setStep(firstUnansweredIndex(list, answersRef.current));
      setStage("questions");
      if (res.resumed) toast.info("Welcome back", "We restored your saved answers so you can pick up where you left off.");
    } catch (e) {
      const err = e as ApiRequestError;
      if (err.status === 409) {
        toast.info("Already submitted", err.message || "You have already submitted this feedback form.");
        router.replace("/student/history");
        return;
      }
      setStartError(err.message || "Could not open this feedback form. Please try again.");
    } finally {
      setStarting(false);
    }
  };

  const goNext = () => {
    if (!current) return;
    if (current.type !== "SECTION") {
      const err = answerError(current, answersRef.current[current.id]);
      if (err) {
        setFieldError(err);
        return;
      }
    }
    setFieldError(null);
    if (safeStep + 1 < visible.length) {
      setDirection(1);
      setStep(safeStep + 1);
    } else {
      toReview();
    }
  };

  const goPrev = () => {
    if (safeStep <= 0) return;
    setFieldError(null);
    setDirection(-1);
    setStep(safeStep - 1);
  };

  const toReview = () => {
    const v = validateAll(questions, answersRef.current);
    if (!v.ok) {
      const missing = v.missing[0];
      const list = getVisibleQuestions(questions, answersRef.current);
      const idx = list.findIndex((q) => q.id === missing.questionId);
      if (idx >= 0) {
        setDirection(-1);
        setStep(idx);
      }
      setFieldError(missing.message);
      toast.error("Almost there", "Please answer all required questions before reviewing your feedback.");
      return;
    }
    setFieldError(null);
    setSubmitError(null);
    setStage("review");
  };

  const editQuestion = (questionId: string) => {
    const idx = visible.findIndex((q) => q.id === questionId);
    if (idx < 0) return;
    setDirection(-1);
    setStep(idx);
    setFieldError(null);
    setStage("questions");
  };

  const setAnswer = (questionId: string, next: AnswerValue) => {
    setFieldError(null);
    setAnswers((prev) => ({ ...prev, [questionId]: next }));
    answersRef.current = { ...answersRef.current, [questionId]: next };
    scheduleSave();
  };

  const submit = async () => {
    setSubmitError(null);
    const v = validateAll(questions, answersRef.current);
    if (!v.ok) {
      const missing = v.missing[0];
      const list = getVisibleQuestions(questions, answersRef.current);
      const idx = list.findIndex((q) => q.id === missing.questionId);
      if (idx >= 0) {
        setDirection(-1);
        setStep(idx);
      }
      setFieldError(missing.message);
      setStage("questions");
      toast.error("Almost there", "Please answer all required questions before submitting.");
      return;
    }

    const secs = Math.min(86400, Math.max(0, Math.round((Date.now() - startedAtRef.current) / 1000)));
    setSubmitting(true);

    if (preview) {
      setResult({ averageRating: averageFromAnswers(questions, answersRef.current), timeSpentSecs: secs });
      setStage("success");
      setSubmitting(false);
      return;
    }

    const id = subIdRef.current;
    if (!id) {
      setSubmitError("Your session has expired. Please reload the page and start again.");
      setSubmitting(false);
      return;
    }

    try {
      const res = await api<{ ok: boolean; averageRating: number | null; submittedAt: string }>(
        `/api/student/submissions/${id}/submit`,
        { method: "POST", body: { timeSpentSecs: secs, answers: toRunnerAnswers(answersRef.current) } },
      );
      if (saveTimer.current) clearTimeout(saveTimer.current);
      setResult({ averageRating: res.averageRating, timeSpentSecs: secs });
      setStage("success");
      router.refresh();
    } catch (e) {
      const err = e as ApiRequestError;
      if (err.status === 409) {
        toast.info("Already submitted", err.message || "This feedback has already been submitted.");
        router.replace("/student/history");
        return;
      }
      if (err.status === 422 && Array.isArray(err.details) && err.details.length) {
        const missingId = (err.details[0] as { questionId?: string })?.questionId;
        const list = getVisibleQuestions(questions, answersRef.current);
        const idx = list.findIndex((q) => q.id === missingId);
        if (idx >= 0) {
          setDirection(-1);
          setStep(idx);
          setStage("questions");
        }
      }
      setSubmitError(err.message || "Could not submit your feedback. Please try again.");
      toast.error("Submission failed", err.message || "Could not submit your feedback. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  /* ------------------------------- Shortcuts ------------------------------- */

  useEffect(() => {
    if (stage !== "questions") return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!target?.isContentEditable;

      if (e.key === "Enter") {
        if (tag === "TEXTAREA") {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            goNext();
          }
          return;
        }
        if (tag === "BUTTON" || tag === "A") return;
        if (e.ctrlKey || e.metaKey || typing) {
          e.preventDefault();
          goNext();
        }
      } else if (e.key === "ArrowLeft") {
        if (typing) return;
        if (safeStep > 0) {
          e.preventDefault();
          goPrev();
        }
      } else if (e.key === "ArrowRight") {
        if (typing) return;
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* -------------------------------- Render --------------------------------- */

  const totalQuestions = counts.total;
  const deadlineDays =
    form.deadline !== null ? Math.ceil((new Date(form.deadline).getTime() - Date.now()) / 86400000) : null;

  const exitControl = preview ? (
    onExit ? (
      <button type="button" onClick={onExit} className="btn btn-ghost btn-sm">
        <X className="h-3.5 w-3.5" /> Exit preview
      </button>
    ) : (
      <Link href={previewBackHref ?? "/admin/feedback"} className="btn btn-ghost btn-sm">
        <X className="h-3.5 w-3.5" /> Back to builder
      </Link>
    )
  ) : (
    <Link href="/student" className="btn btn-ghost btn-sm">
      <X className="h-3.5 w-3.5" /> Exit
    </Link>
  );

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#04050d] text-slate-100">
      {/* ambient themed background */}
      <div aria-hidden className="pointer-events-none fixed inset-0">
        <div
          className="orb left-[-14%] top-[-12%] h-[560px] w-[560px] animate-aurora"
          style={{ background: `${theme.from}38`, opacity: 0.9 }}
        />
        <div
          className="orb bottom-[-18%] right-[-10%] h-[520px] w-[520px] animate-aurora-slow"
          style={{ background: `${theme.to}2e`, opacity: 0.9 }}
        />
        <div
          className="orb left-[35%] top-[35%] h-[420px] w-[420px]"
          style={{ background: `${theme.accent}14` }}
        />
        <div className="bg-grid mask-fade-radial absolute inset-0 opacity-50" />
      </div>

      {/* top bar */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-white/[0.06] bg-[#04050d]/72 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4 sm:px-6">
          {preview ? (
            <Brand href={previewBackHref ?? "/admin/feedback"} size="sm" tagline={false} />
          ) : (
            <Brand href="/student" size="sm" tagline={false} />
          )}
          {preview ? (
            <span className="hidden items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 sm:inline-flex">
              <Eye className="h-3 w-3" /> Preview mode
            </span>
          ) : null}

          <div className="ml-auto flex items-center gap-2">
            {stage === "questions" || stage === "review" ? (
              <>
                {!preview ? (
                  <span className="hidden items-center gap-1.5 text-[11.5px] font-medium sm:inline-flex">
                    {saveState === "saving" ? (
                      <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-white/25 border-t-white" />
                    ) : saveState === "error" ? (
                      <Flag className="h-3.5 w-3.5 text-rose-300" />
                    ) : saveState === "saved" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                    ) : (
                      <CloudIcon />
                    )}
                    <span
                      className={cn(
                        saveState === "error" ? "text-rose-300" : saveState === "saved" ? "text-emerald-300" : "text-slate-400",
                      )}
                      title={savedAt ? `Saved ${formatDateTime(savedAt)}` : undefined}
                    >
                      {saveState === "saving"
                        ? "Saving…"
                        : saveState === "error"
                          ? "Not saved — retrying on next change"
                          : saveState === "saved"
                            ? "All changes saved"
                            : "Autosave on"}
                    </span>
                  </span>
                ) : (
                  <span className="hidden items-center gap-1.5 text-[11.5px] text-slate-500 sm:inline-flex">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400/80" /> Nothing is saved in preview
                  </span>
                )}
              </>
            ) : null}
            {exitControl}
          </div>
        </div>
      </header>

      {stage === "success" ? <Confetti /> : null}

      <main ref={topRef} className="relative mx-auto w-full max-w-3xl px-4 pb-16 pt-24 sm:px-6 sm:pt-28">
        <AnimatePresence mode="wait" custom={direction}>
          {/* ================================ WELCOME ================================ */}
          {stage === "welcome" ? (
            <motion.section
              key="welcome"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -18, filter: "blur(6px)" }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto max-w-2xl"
            >
              <div className="glass-strong gradient-ring relative overflow-hidden rounded-[32px] p-6 sm:p-10">
                <div
                  className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full blur-3xl"
                  style={{ background: `${theme.from}40` }}
                />
                <div
                  className="relative mb-6 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em]"
                  style={{ borderColor: `${theme.accent}44`, background: `${theme.from}1f`, color: theme.accent }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {form.title}
                </div>

                <h1 className="relative text-balance font-display text-3xl font-semibold leading-[1.12] tracking-tight text-white sm:text-[2.6rem]">
                  {form.welcomeTitle || "Your voice shapes what comes next."}
                </h1>
                <p className="relative mt-4 max-w-xl text-[15px] leading-relaxed text-slate-300/85">
                  {form.welcomeMessage ||
                    form.description ||
                    "Thank you for taking a few minutes to share your experience. Your honest feedback helps faculty and the institution improve every semester."}
                </p>

                <div className="relative mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[
                    { icon: ListChecks, label: `${totalQuestions} question${totalQuestions === 1 ? "" : "s"}`, hint: "One at a time" },
                    { icon: Clock, label: `~${form.estimatedMinutes} min`, hint: "Estimated time" },
                    {
                      icon: CalendarClock,
                      label: form.deadline ? formatDate(form.deadline) : "Open",
                      hint:
                        form.deadline && deadlineDays !== null
                          ? deadlineDays <= 0
                            ? "Due today"
                            : `Due in ${deadlineDays} day${deadlineDays === 1 ? "" : "s"}`
                          : "No deadline",
                    },
                    {
                      icon: form.anonymous ? Lock : ShieldCheck,
                      label: form.anonymous ? "Anonymous" : "Identified",
                      hint: form.anonymous ? "Name hidden in reports" : "Visible to admin only",
                    },
                  ].map((m) => (
                    <div key={m.hint} className="rounded-2xl border border-white/[0.07] bg-white/[0.028] px-3.5 py-3">
                      <m.icon className="h-4 w-4" style={{ color: theme.accent }} />
                      <p className="mt-2 truncate text-[13px] font-semibold text-white">{m.label}</p>
                      <p className="mt-0.5 truncate text-[10.5px] text-slate-500">{m.hint}</p>
                    </div>
                  ))}
                </div>

                {initialHadProgress && !preview ? (
                  <div className="relative mt-6 flex items-start gap-3 rounded-2xl border border-sky-400/20 bg-sky-500/[0.08] px-4 py-3 text-[13px] leading-relaxed text-sky-100/90">
                    <Timer className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                    <span>
                      You already have saved progress on this form. Choose <span className="font-semibold text-white">Resume feedback</span> to
                      continue where you left off — nothing is lost.
                    </span>
                  </div>
                ) : null}

                {startError ? (
                  <div role="alert" className="relative mt-6 flex items-start gap-2.5 rounded-2xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-[13px] leading-relaxed text-rose-200">
                    <X className="mt-0.5 h-4 w-4 shrink-0" /> {startError}
                  </div>
                ) : null}

                <div className="relative mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => void start()}
                    disabled={starting || totalQuestions === 0}
                    className="btn btn-primary group px-7 py-3.5 text-[15px] disabled:cursor-not-allowed disabled:opacity-50"
                    style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})`, boxShadow: `0 20px 50px -18px ${theme.glow}` }}
                  >
                    {starting ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Preparing…
                      </>
                    ) : (
                      <>
                        {initialHadProgress ? "Resume feedback" : preview ? "Start preview" : "Start feedback"}
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </>
                    )}
                  </button>
                  {initialHadProgress ? (
                    <button type="button" onClick={() => { setAnswers({}); answersRef.current = {}; void start(); }} disabled={starting} className="btn btn-ghost px-5 py-3.5 text-sm">
                      Start over
                    </button>
                  ) : null}
                  {totalQuestions === 0 ? (
                    <p className="text-[12.5px] text-amber-200/80">This form has no questions yet.</p>
                  ) : null}
                </div>

                <p className="relative mt-6 flex items-start gap-2 text-[11.5px] leading-relaxed text-slate-500">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {form.anonymous
                    ? "This feedback is anonymous — your name is never attached to your answers in responses, exports or analytics."
                    : "Your answers are saved automatically as you go and are only used to improve the student experience."}
                </p>
              </div>
            </motion.section>
          ) : null}

          {/* =============================== QUESTIONS =============================== */}
          {stage === "questions" && current ? (
            <motion.section
              key="questions"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -16, filter: "blur(6px)" }}
              transition={{ duration: 0.3 }}
            >
              {/* progress */}
              <div className="mb-7">
                <div className="mb-2 flex items-center justify-between gap-4 text-[11.5px] font-medium">
                  <span className="text-slate-400">
                    {current.type === "SECTION" ? "Section break" : `Question ${Math.min(safeStep + 1, visible.length)} of ${visible.length}`}
                    {studentName && !preview ? <span className="hidden text-slate-600 sm:inline"> · {studentName}</span> : null}
                  </span>
                  <span className="tabular font-semibold" style={{ color: theme.accent }}>
                    {Math.round(progress * 100)}% complete
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: theme.gradient }}
                    animate={{ width: `${Math.max(4, Math.round(progress * 100))}%` }}
                    transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
              </div>

              <div className="relative">
                <AnimatePresence mode="wait" custom={direction} initial={false}>
                  <motion.div
                    key={current.id}
                    custom={direction}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, x: direction * 56, filter: "blur(8px)" }}
                    animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, x: direction * -56, filter: "blur(8px)" }}
                    transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {current.type === "SECTION" ? (
                      <div className="glass-strong gradient-ring relative overflow-hidden rounded-[30px] p-7 sm:p-11">
                        <div
                          className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full blur-3xl"
                          style={{ background: `${theme.from}38` }}
                        />
                        <div className="relative flex items-center gap-2.5">
                          <span
                            className="grid h-9 w-9 place-items-center rounded-xl text-white"
                            style={{ background: theme.gradient, boxShadow: `0 12px 30px -10px ${theme.glow}` }}
                          >
                            <Flag className="h-4 w-4" />
                          </span>
                          <span className="text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: theme.accent }}>
                            New section
                          </span>
                        </div>
                        <h2 className="relative mt-6 text-balance font-display text-2xl font-semibold leading-snug tracking-tight text-white sm:text-[2rem]">
                          {current.title}
                        </h2>
                        {current.description ? (
                          <p className="relative mt-4 max-w-xl text-[15px] leading-relaxed text-slate-300/85">{current.description}</p>
                        ) : null}
                        <div className="relative mt-9 flex items-center gap-3">
                          <button
                            type="button"
                            onClick={goNext}
                            className="btn btn-primary group px-6 py-3"
                            style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})`, boxShadow: `0 18px 44px -16px ${theme.glow}` }}
                          >
                            Continue <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                          </button>
                          <span className="hidden items-center gap-1.5 text-[11.5px] text-slate-500 sm:inline-flex">
                            or press <kbd className="rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">Enter ↵</kbd>
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="glass-strong gradient-ring relative overflow-hidden rounded-[30px] p-6 sm:p-9">
                        <div
                          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full blur-3xl"
                          style={{ background: `${theme.from}33` }}
                        />
                        <div className="relative mb-4 flex flex-wrap items-center gap-2">
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.14em]"
                            style={{ borderColor: `${theme.accent}40`, background: `${theme.from}18`, color: theme.accent }}
                          >
                            Question {Math.min(safeStep + 1, visible.length)}
                          </span>
                          <span
                            className={cn(
                              "rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.12em]",
                              current.required
                                ? "border-amber-400/20 bg-amber-500/10 text-amber-200/90"
                                : "border-white/10 bg-white/[0.04] text-slate-500",
                            )}
                          >
                            {current.required ? "Required" : "Optional"}
                          </span>
                        </div>

                        <h2 className="relative text-balance font-display text-[22px] font-semibold leading-snug tracking-tight text-white sm:text-[28px]">
                          {current.title}
                        </h2>
                        {current.description ? (
                          <p className="relative mt-2.5 max-w-2xl text-[14px] leading-relaxed text-slate-400">{current.description}</p>
                        ) : null}

                        <div className="relative mt-7">
                          <QuestionInput
                            question={current}
                            value={answers[current.id]}
                            onChange={(next) => setAnswer(current.id, next)}
                            theme={form.theme}
                            error={fieldError}
                          />
                        </div>

                        <AnimatePresence>
                          {fieldError ? (
                            <motion.p
                              key={fieldError}
                              id={`qerr-${current.id}`}
                              role="alert"
                              initial={{ opacity: 0, y: -6, height: 0 }}
                              animate={{ opacity: 1, y: 0, height: "auto" }}
                              exit={{ opacity: 0, height: 0 }}
                              className="relative mt-4 overflow-hidden text-[12.5px] font-medium text-rose-300"
                            >
                              {fieldError}
                            </motion.p>
                          ) : null}
                        </AnimatePresence>

                        <div className="relative mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-5">
                          <button type="button" onClick={goPrev} disabled={safeStep === 0} className="btn btn-ghost btn-sm px-4 disabled:opacity-30">
                            <ArrowLeft className="h-3.5 w-3.5" /> Previous
                          </button>
                          <div className="flex items-center gap-3">
                            <span className="hidden items-center gap-1.5 text-[11.5px] text-slate-500 md:inline-flex">
                              <kbd className="rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">Enter ↵</kbd>
                              to continue
                            </span>
                            <button
                              type="button"
                              onClick={goNext}
                              className="btn btn-primary group px-6 py-3"
                              style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})`, boxShadow: `0 18px 44px -16px ${theme.glow}` }}
                            >
                              {safeStep + 1 < visible.length ? "Next" : "Review answers"}
                              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              <p className="mt-5 text-center text-[11.5px] text-slate-600">
                {preview ? "Preview navigation mirrors the student experience." : "Progress is saved automatically after every answer. You can safely close this tab and resume later."}
              </p>
            </motion.section>
          ) : null}

          {/* ================================ REVIEW ================================= */}
          {stage === "review" ? (
            <motion.section
              key="review"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -18, filter: "blur(6px)" }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="mb-6 text-center">
                <span
                  className="mb-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em]"
                  style={{ borderColor: `${theme.accent}40`, background: `${theme.from}1a`, color: theme.accent }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Almost done
                </span>
                <h1 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">Review your answers</h1>
                <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-slate-400">
                  Give everything a final look. You can edit any answer before submitting — once submitted, this feedback cannot be changed.
                </p>
              </div>

              <div className="glass-strong gradient-ring overflow-hidden rounded-[28px]">
                <ul className="divide-y divide-white/[0.06]">
                  {visible
                    .filter((q) => q.type !== "SECTION")
                    .map((q, i) => {
                      const a = answers[q.id];
                      const answered = isAnswerFilled(q, a);
                      return (
                        <li key={q.id} className="flex items-start gap-3.5 px-5 py-4 sm:px-7">
                          <span
                            className={cn(
                              "mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border text-[11px] font-bold",
                              answered ? "border-transparent text-[#0a0c1c]" : "border-white/10 bg-white/[0.03] text-slate-500",
                            )}
                            style={answered ? { background: theme.accent } : undefined}
                          >
                            {answered ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13.5px] font-medium leading-snug text-slate-200">
                              {q.title}
                              {q.required ? <span className="ml-1 text-amber-300/80">*</span> : null}
                            </p>
                            <p
                              className={cn(
                                "mt-1.5 whitespace-pre-wrap break-words text-[13.5px] leading-relaxed",
                                answered ? "text-white" : "italic text-slate-500",
                              )}
                            >
                              {formatRunnerAnswer(q, a)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => editQuestion(q.id)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11.5px] font-medium text-slate-300 transition hover:border-white/25 hover:text-white"
                          >
                            <Pencil className="h-3 w-3" /> Edit
                          </button>
                        </li>
                      );
                    })}
                </ul>
              </div>

              {submitError ? (
                <div role="alert" className="mt-5 flex items-start gap-2.5 rounded-2xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-[13px] leading-relaxed text-rose-200">
                  <X className="mt-0.5 h-4 w-4 shrink-0" /> {submitError}
                </div>
              ) : null}

              <div className="mt-6 flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setDirection(-1);
                    setStep(Math.max(0, visible.length - 1));
                    setStage("questions");
                  }}
                  className="btn btn-ghost px-5 py-3"
                >
                  <ArrowLeft className="h-4 w-4" /> Back to questions
                </button>
                <button
                  type="button"
                  onClick={() => void submit()}
                  disabled={submitting}
                  className="btn btn-primary group px-7 py-3.5 text-[15px]"
                  style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})`, boxShadow: `0 20px 50px -18px ${theme.glow}` }}
                >
                  {submitting ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Submitting…
                    </>
                  ) : (
                    <>
                      {preview ? "Finish preview" : "Submit feedback"} <Send className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </>
                  )}
                </button>
              </div>
              <p className="mt-4 text-center text-[11.5px] text-slate-600">
                {preview ? "Preview only — no response will be stored." : `${counts.answered} of ${counts.total} questions answered`}
              </p>
            </motion.section>
          ) : null}

          {/* ================================ SUCCESS ================================ */}
          {stage === "success" && result ? (
            <motion.section
              key="success"
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto max-w-2xl"
            >
              <div className="glass-strong gradient-ring relative overflow-hidden rounded-[32px] p-7 text-center sm:p-11">
                <div
                  className="pointer-events-none absolute left-1/2 top-[-120px] h-72 w-72 -translate-x-1/2 rounded-full blur-3xl"
                  style={{ background: `${theme.accent}44` }}
                />
                <motion.div
                  initial={{ scale: 0, rotate: -25 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 240, damping: 15, delay: 0.12 }}
                  className="relative mx-auto grid h-24 w-24 place-items-center rounded-full text-white"
                  style={{ background: theme.gradient, boxShadow: `0 26px 70px -18px ${theme.glow}` }}
                >
                  <motion.svg viewBox="0 0 52 52" className="h-11 w-11">
                    <motion.path
                      d="M14 27 L23 36 L39 17"
                      fill="none"
                      stroke="white"
                      strokeWidth={5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ delay: 0.45, duration: 0.45, ease: "easeOut" }}
                    />
                  </motion.svg>
                </motion.div>

                <h1 className="relative mt-7 text-balance font-display text-3xl font-semibold tracking-tight text-white sm:text-[2.4rem]">
                  {form.thankYouTitle || "Thank you for your feedback!"}
                </h1>
                <p className="relative mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-slate-300/85">
                  {form.thankYouMessage ||
                    "Your response has been recorded and will help shape decisions for students like you. We really appreciate the time you took to share your experience."}
                </p>

                <div className="relative mx-auto mt-8 grid max-w-lg grid-cols-3 gap-2.5">
                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-4">
                    <Star className="mx-auto h-4 w-4 fill-amber-300 text-amber-300" />
                    <p className="mt-2 font-display text-xl font-bold text-white">
                      {result.averageRating !== null ? `${result.averageRating.toFixed(1)}` : "—"}
                      <span className="text-xs font-medium text-slate-500"> / 5</span>
                    </p>
                    <p className="mt-0.5 text-[10.5px] uppercase tracking-wider text-slate-500">Your avg rating</p>
                  </div>
                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-4">
                    <Timer className="mx-auto h-4 w-4" style={{ color: theme.accent }} />
                    <p className="mt-2 font-display text-xl font-bold text-white">
                      {result.timeSpentSecs >= 60 ? `${Math.floor(result.timeSpentSecs / 60)}m ${result.timeSpentSecs % 60}s` : `${result.timeSpentSecs}s`}
                    </p>
                    <p className="mt-0.5 text-[10.5px] uppercase tracking-wider text-slate-500">Time taken</p>
                  </div>
                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-4">
                    <ListChecks className="mx-auto h-4 w-4 text-emerald-300" />
                    <p className="mt-2 font-display text-xl font-bold text-white">{counts.answered}</p>
                    <p className="mt-0.5 text-[10.5px] uppercase tracking-wider text-slate-500">Answered</p>
                  </div>
                </div>

                {preview ? (
                  <div className="relative mt-7 flex items-start gap-2.5 rounded-2xl border border-amber-400/20 bg-amber-500/[0.07] px-4 py-3 text-left text-[12.5px] leading-relaxed text-amber-100/85">
                    <Eye className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    This is a preview. No response was saved and no notification was sent — students will see this exact success screen after submitting.
                  </div>
                ) : null}

                <div className="relative mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => void start()}
                    className="btn btn-ghost px-5 py-3"
                  >
                    <Sparkles className="h-4 w-4" style={{ color: theme.accent }} /> Try again
                  </button>
                  {preview ? (
                    onExit ? (
                      <button type="button" onClick={onExit} className="btn btn-primary px-6 py-3">
                        Back to builder <ArrowRight className="h-4 w-4" />
                      </button>
                    ) : (
                      <Link href={previewBackHref ?? "/admin/feedback"} className="btn btn-primary px-6 py-3">
                        Back to builder <ArrowRight className="h-4 w-4" />
                      </Link>
                    )
                  ) : (
                    <>
                      <Link href="/student/history" className="btn btn-ghost px-5 py-3">
                        View my history
                      </Link>
                      <Link href="/student" className="btn btn-primary px-6 py-3">
                        Back to dashboard <ArrowRight className="h-4 w-4" />
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </motion.section>
          ) : null}
        </AnimatePresence>

        {stage === "questions" && !current ? (
          <div className="glass-strong rounded-3xl p-10 text-center">
            <p className="font-display text-xl font-semibold text-white">Nothing to answer here</p>
            <p className="mt-2 text-sm text-slate-400">This form does not have any visible questions right now.</p>
            {preview ? (
              <button type="button" onClick={onExit} className="btn btn-primary mt-6">
                Back to builder
              </button>
            ) : (
              <Link href="/student" className="btn btn-primary mt-6">
                Back to dashboard
              </Link>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}

function CloudIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-slate-500" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M17.5 19a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.34 9.5 4 4 0 0 0 7 19h10.5Z" />
    </svg>
  );
}
