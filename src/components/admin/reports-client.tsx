"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Database,
  FileDown,
  FileSpreadsheet,
  FileText,
  Filter,
  History,
  Layers,
  Loader2,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Table2,
  Users,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/shell";
import { EmptyState, Pill } from "@/components/ui/misc";
import { Reveal } from "@/components/ui/effects";
import { useToast } from "@/components/providers/toast-provider";
import { triggerDownload } from "@/lib/client";
import { cn, formatDateTime, timeAgo, toDayInput } from "@/lib/utils";

type FormOpt = { id: string; title: string };
type CourseOpt = { id: string; name: string; code: string };
type BatchOpt = { id: string; name: string; courseId: string };
export type ExportLog = { id: string; actorName: string; action: string; createdAt: string; meta: { format?: string; type?: string; rows?: number; title?: string; recipients?: number; audience?: string } };

type ReportType = "summary" | "responses";
type FormatKey = "csv" | "xlsx" | "pdf";

const FORMATS: { key: FormatKey; name: string; ext: string; blurb: string; icon: typeof FileText; badge: string; tone: string }[] = [
  { key: "csv", name: "CSV", ext: ".csv", blurb: "Universal, lightweight and opens anywhere. Great for importing into other tools.", icon: FileText, badge: "text-emerald-200 border-emerald-400/25 bg-emerald-500/10", tone: "from-emerald-500/25 to-teal-500/5" },
  { key: "xlsx", name: "Excel Workbook", ext: ".xlsx", blurb: "Styled, multi-sheet workbook with filters, frozen headers and auto-fit columns.", icon: FileSpreadsheet, badge: "text-emerald-200 border-emerald-400/25 bg-emerald-500/10", tone: "from-green-500/25 to-emerald-500/5" },
  { key: "pdf", name: "PDF Report", ext: ".pdf", blurb: "Print-ready document with branded cover band and paginated tables for sharing.", icon: FileDown, badge: "text-rose-200 border-rose-400/25 bg-rose-500/10", tone: "from-rose-500/25 to-orange-500/5" },
];

const SUMMARY_CONTENTS = [
  "Overview — headline metrics and the reporting period",
  "Distribution — how ratings spread across 1–5 stars",
  "Courses & Batches — participation and average ratings",
  "Faculty — per-faculty response volume and scores",
  "Questions — every rated question with avg / max / normalised score",
  "Forms — expected vs submitted, drafts and participation",
];

const RESPONSE_CONTENTS = [
  "One row per response: student, roll number, email, course, batch",
  "Status, started at, submitted at, average rating and time spent",
  "Pick a single form to get one column per question",
  "Or export across all forms with a combined answers column",
  "Drafts (in progress) are included unless you filter to Submitted",
];

export function ReportsClient({
  forms,
  courses,
  batches,
  recentExports,
}: {
  forms: FormOpt[];
  courses: CourseOpt[];
  batches: BatchOpt[];
  recentExports: ExportLog[];
}) {
  const toast = useToast();
  const router = useRouter();

  const [type, setType] = useState<ReportType>("summary");
  const [format, setFormat] = useState<FormatKey>("xlsx");
  const [from, setFrom] = useState(() => toDayInput(new Date(Date.now() - 29 * 86400000)));
  const [to, setTo] = useState(() => toDayInput(new Date()));
  const [courseId, setCourseId] = useState("");
  const [batchId, setBatchId] = useState("");
  const [formId, setFormId] = useState("");
  const [status, setStatus] = useState<"ALL" | "SUBMITTED" | "IN_PROGRESS">("SUBMITTED");
  const [search, setSearch] = useState("");
  const [generating, setGenerating] = useState(false);
  const [rangeError, setRangeError] = useState<string | null>(null);

  const filterBatches = useMemo(() => (courseId ? batches.filter((b) => b.courseId === courseId) : batches), [batches, courseId]);

  const params = useMemo(() => {
    const p: Record<string, string> = { type, format, from, to };
    if (courseId) p.courseId = courseId;
    if (batchId) p.batchId = batchId;
    if (type === "responses") {
      if (formId) p.formId = formId;
      if (status && status !== "ALL") p.status = status;
      if (search.trim()) p.search = search.trim();
    }
    return p;
  }, [type, format, from, to, courseId, batchId, formId, status, search]);

  const setPreset = (days: number | "month" | "all") => {
    const now = new Date();
    setRangeError(null);
    if (days === "month") {
      setFrom(toDayInput(new Date(now.getFullYear(), now.getMonth(), 1)));
      setTo(toDayInput(now));
    } else if (days === "all") {
      setFrom("");
      setTo("");
    } else {
      setFrom(toDayInput(new Date(now.getTime() - (days - 1) * 86400000)));
      setTo(toDayInput(now));
    }
  };

  const selectedFormat = FORMATS.find((f) => f.key === format)!;
  const selectedCourse = courses.find((c) => c.id === courseId);
  const selectedBatch = batches.find((b) => b.id === batchId);
  const selectedForm = forms.find((f) => f.id === formId);

  const generate = async (e?: FormEvent) => {
    e?.preventDefault();
    if (generating) return;
    if (from && to && new Date(from) > new Date(to)) {
      setRangeError("The start date must be on or before the end date.");
      return;
    }
    setRangeError(null);
    setGenerating(true);
    try {
      const sp = new URLSearchParams(params);
      const url = `/api/admin/export?${sp.toString()}`;
      triggerDownload(url);
      toast.success(
        `${type === "summary" ? "Analytics report" : "Response data"} export started`,
        `Your ${selectedFormat.name} file is being generated by the server and will download in a moment.`,
      );
      // Give the server a moment to log the export, then refresh recent activity.
      await new Promise((r) => setTimeout(r, 900));
      router.refresh();
    } catch (err) {
      toast.error("Could not generate export", (err as Error).message);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div>
      <AdminPageHeader
        eyebrow="Exports"
        icon={FileDown}
        title="Reports"
        description="Build a report from live data and download it in the format your audience needs. Every export is generated on the server from PostgreSQL and recorded in the activity trail."
        actions={
          <Link href="/admin/analytics" className="btn btn-ghost btn-sm">
            <BarChart3 className="h-4 w-4" /> Explore analytics
          </Link>
        }
      />

      <form onSubmit={generate} className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          {/* Step 1: type */}
          <Reveal>
            <section className="glass gradient-ring overflow-hidden rounded-3xl">
              <div className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-4">
                <span className="grid h-8 w-8 place-items-center rounded-xl border border-violet-300/20 bg-violet-500/15 text-[12px] font-bold text-violet-200">1</span>
                <div>
                  <h2 className="font-display text-[15px] font-semibold text-white">What would you like to report on?</h2>
                  <p className="text-[12px] text-slate-500">Choose aggregated insights or the raw response records.</p>
                </div>
              </div>
              <div className="grid gap-3 p-5 sm:grid-cols-2">
                {(
                  [
                    { key: "summary" as const, title: "Analytics Summary Report", desc: "A polished multi-sheet overview of participation, ratings, courses, batches, faculty and question-level scores for the selected period.", icon: BarChart3, tone: "from-violet-500/25 via-indigo-500/10 to-transparent", accent: "border-violet-300/50 bg-violet-500/[0.07]", chip: "border-violet-300/25 bg-violet-500/15 text-violet-200" },
                    { key: "responses" as const, title: "Response Data Export", desc: "Row-level data: one record per response with student details, timing and every answer. Optional per-question columns when you pick a form.", icon: Database, tone: "from-cyan-500/25 via-sky-500/10 to-transparent", accent: "border-cyan-300/50 bg-cyan-500/[0.07]", chip: "border-cyan-300/25 bg-cyan-500/15 text-cyan-200" },
                  ]
                ).map((opt) => {
                  const active = type === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setType(opt.key)}
                      aria-pressed={active}
                      className={cn(
                        "group relative overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200",
                        active ? opt.accent : "border-white/[0.08] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.035]",
                      )}
                    >
                      <div className={cn("pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br opacity-60 blur-2xl", opt.tone)} />
                      <div className="relative flex items-start justify-between gap-3">
                        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl border", opt.chip)}>
                          <opt.icon className="h-4.5 w-4.5" />
                        </span>
                        <span className={cn("grid h-5 w-5 place-items-center rounded-full border transition", active ? "border-violet-300 bg-gradient-to-br from-violet-500 to-indigo-500 text-white" : "border-white/15 text-transparent")}>
                          <Check className="h-3 w-3" />
                        </span>
                      </div>
                      <h3 className="relative mt-3.5 font-display text-[15px] font-semibold tracking-tight text-white">{opt.title}</h3>
                      <p className="relative mt-1.5 text-[12.5px] leading-relaxed text-slate-400">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </section>
          </Reveal>

          {/* Step 2: scope */}
          <Reveal delay={0.05}>
            <section className="glass overflow-hidden rounded-3xl">
              <div className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-4">
                <span className="grid h-8 w-8 place-items-center rounded-xl border border-sky-300/20 bg-sky-500/15 text-[12px] font-bold text-sky-200">2</span>
                <div>
                  <h2 className="font-display text-[15px] font-semibold text-white">Scope &amp; filters</h2>
                  <p className="text-[12px] text-slate-500">Narrow the data by period, course, batch{type === "responses" ? ", form or status" : " or audience"}.</p>
                </div>
              </div>
              <div className="space-y-5 p-5">
                {/* Period */}
                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-slate-200">
                      <CalendarDays className="h-4 w-4 text-sky-300" /> Reporting period
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { label: "Last 7 days", v: 7 as const },
                        { label: "Last 30 days", v: 30 as const },
                        { label: "Last 90 days", v: 90 as const },
                        { label: "This month", v: "month" as const },
                        { label: "All time", v: "all" as const },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setPreset(p.v)}
                          className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11.5px] font-medium text-slate-300 transition hover:border-sky-300/35 hover:text-white"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="rp-from" className="label">From <span className="text-slate-600">(leave empty for all time)</span></label>
                      <input id="rp-from" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setRangeError(null); }} className="input-base !py-2 text-[13px]" style={{ colorScheme: "dark" }} max={to || undefined} />
                    </div>
                    <div>
                      <label htmlFor="rp-to" className="label">To <span className="text-slate-600">(inclusive, end of day)</span></label>
                      <input id="rp-to" type="date" value={to} onChange={(e) => { setTo(e.target.value); setRangeError(null); }} className="input-base !py-2 text-[13px]" style={{ colorScheme: "dark" }} min={from || undefined} />
                    </div>
                  </div>
                  {rangeError ? <p role="alert" className="mt-2 text-[12px] font-medium text-rose-300">{rangeError}</p> : null}
                </div>

                {/* Audience filters */}
                <div className="grid gap-3 border-t border-white/[0.06] pt-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="rp-course" className="label">Course</label>
                    <select id="rp-course" value={courseId} onChange={(e) => { setCourseId(e.target.value); setBatchId(""); }} className="input-base !py-2 text-[13px] cursor-pointer">
                      <option value="">All courses</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>{c.code} · {c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="rp-batch" className="label">Batch</label>
                    <select id="rp-batch" value={batchId} onChange={(e) => setBatchId(e.target.value)} className="input-base !py-2 text-[13px] cursor-pointer">
                      <option value="">All batches</option>
                      {filterBatches.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Response-only filters */}
                <AnimatePresence initial={false}>
                  {type === "responses" ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="grid gap-3 border-t border-white/[0.06] pt-4 sm:grid-cols-3">
                        <div>
                          <label htmlFor="rp-form" className="label">Specific form <span className="text-slate-600">(optional)</span></label>
                          <select id="rp-form" value={formId} onChange={(e) => setFormId(e.target.value)} className="input-base !py-2 text-[13px] cursor-pointer">
                            <option value="">All forms</option>
                            {forms.map((f) => (
                              <option key={f.id} value={f.id}>{f.title}</option>
                            ))}
                          </select>
                          <p className="mt-1 text-[11px] text-slate-500">Pick one form to add a column per question.</p>
                        </div>
                        <div>
                          <label htmlFor="rp-status" className="label">Response status</label>
                          <select id="rp-status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="input-base !py-2 text-[13px] cursor-pointer">
                            <option value="SUBMITTED">Submitted only</option>
                            <option value="IN_PROGRESS">In-progress drafts</option>
                            <option value="ALL">All responses</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="rp-search" className="label">Search <span className="text-slate-600">(optional)</span></label>
                          <input id="rp-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Student, roll no or form..." className="input-base !py-2 text-[13px]" maxLength={120} />
                        </div>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>

                {/* Active filter summary */}
                <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-4">
                  <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Included</span>
                  <Pill tone="violet">
                    <CalendarDays className="h-3 w-3" />
                    {from && to ? `${from} → ${to}` : from ? `From ${from}` : to ? `Until ${to}` : "All time"}
                  </Pill>
                  <Pill tone="cyan">{selectedCourse ? `${selectedCourse.code} · ${selectedCourse.name}` : "All courses"}</Pill>
                  {selectedBatch ? <Pill tone="cyan"><Layers className="h-3 w-3" /> {selectedBatch.name}</Pill> : null}
                  {type === "responses" ? (
                    <>
                      <Pill tone="emerald">{selectedForm ? selectedForm.title : "All forms"}</Pill>
                      <Pill tone="amber">{status === "ALL" ? "Submitted + drafts" : status === "SUBMITTED" ? "Submitted only" : "Drafts only"}</Pill>
                    </>
                  ) : null}
                </div>
              </div>
            </section>
          </Reveal>

          {/* Step 3: format */}
          <Reveal delay={0.1}>
            <section className="glass overflow-hidden rounded-3xl">
              <div className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-4">
                <span className="grid h-8 w-8 place-items-center rounded-xl border border-emerald-300/20 bg-emerald-500/15 text-[12px] font-bold text-emerald-200">3</span>
                <div>
                  <h2 className="font-display text-[15px] font-semibold text-white">Choose a format</h2>
                  <p className="text-[12px] text-slate-500">Every format contains the same data, styled for its purpose.</p>
                </div>
              </div>
              <div className="grid gap-3 p-5 sm:grid-cols-3">
                {FORMATS.map((f) => {
                  const active = format === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setFormat(f.key)}
                      aria-pressed={active}
                      className={cn(
                        "relative overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200",
                        active ? "border-violet-300/50 bg-violet-500/[0.08] shadow-[0_18px_44px_-24px_rgba(139,92,246,0.7)]" : "border-white/[0.08] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.035]",
                      )}
                    >
                      <div className={cn("pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br blur-2xl", f.tone)} />
                      <div className="relative flex items-start justify-between">
                        <span className={cn("grid h-10 w-10 place-items-center rounded-xl border", f.badge)}>
                          <f.icon className="h-4.5 w-4.5" />
                        </span>
                        {active ? (
                          <span className="grid h-5 w-5 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-500 text-white">
                            <Check className="h-3 w-3" />
                          </span>
                        ) : null}
                      </div>
                      <p className="relative mt-3 font-display text-[14.5px] font-semibold text-white">
                        {f.name} <span className="ml-1 font-mono text-[11px] font-normal text-slate-500">{f.ext}</span>
                      </p>
                      <p className="relative mt-1 text-[12px] leading-relaxed text-slate-400">{f.blurb}</p>
                    </button>
                  );
                })}
              </div>
            </section>
          </Reveal>
        </div>

        {/* Right column: summary + generate + recent */}
        <div className="space-y-5">
          <Reveal delay={0.08}>
            <section className="glass-strong gradient-ring overflow-hidden rounded-3xl xl:sticky xl:top-[84px]">
              <div className="relative h-1.5 w-full bg-gradient-to-r from-violet-500 via-indigo-400 to-cyan-400" />
              <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-violet-500/20 blur-3xl" />
              <div className="relative p-5">
                <div className="flex items-start gap-3">
                  <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl border", selectedFormat.badge)}>
                    <selectedFormat.icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-violet-200/80">Ready to generate</p>
                    <h3 className="mt-0.5 font-display text-[16px] font-semibold leading-snug text-white">
                      {type === "summary" ? "Analytics Summary" : "Response Data"} · {selectedFormat.name}
                    </h3>
                  </div>
                </div>

                <dl className="mt-4 space-y-2 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3.5 text-[12px]">
                  {[
                    { k: "Report", v: type === "summary" ? "Analytics Summary Report" : "Response Data Export" },
                    { k: "Format", v: `${selectedFormat.name} (${selectedFormat.ext})` },
                    { k: "Period", v: from && to ? `${from} → ${to}` : from ? `From ${from}` : to ? `Until ${to}` : "All time" },
                    { k: "Course", v: selectedCourse ? `${selectedCourse.code} · ${selectedCourse.name}` : "All courses" },
                    { k: "Batch", v: selectedBatch ? selectedBatch.name : "All batches" },
                    ...(type === "responses"
                      ? [
                          { k: "Form", v: selectedForm ? selectedForm.title : "All forms" },
                          { k: "Status", v: status === "ALL" ? "Submitted + drafts" : status === "SUBMITTED" ? "Submitted only" : "Drafts only" },
                        ]
                      : []),
                  ].map((row) => (
                    <div key={row.k} className="flex items-start justify-between gap-3">
                      <dt className="shrink-0 text-slate-500">{row.k}</dt>
                      <dd className="min-w-0 text-right text-[12px] font-medium text-slate-200">{row.v}</dd>
                    </div>
                  ))}
                </dl>

                <button type="submit" disabled={generating} className="btn btn-primary mt-4 w-full py-3 text-[13.5px]">
                  {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
                  {generating ? "Generating your file..." : `Generate ${selectedFormat.name}`}
                  {!generating ? <ArrowRight className="h-4 w-4" /> : null}
                </button>
                <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300/80" />
                  Generated live from PostgreSQL · admin session required · exports are recorded in the activity log.
                </p>
              </div>
            </section>
          </Reveal>

          <Reveal delay={0.12}>
            <section className="glass overflow-hidden rounded-3xl">
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
                <h3 className="flex items-center gap-2 font-display text-[14.5px] font-semibold text-white">
                  <Sparkles className="h-4 w-4 text-violet-300" /> What&apos;s inside
                </h3>
                <span className="text-[11px] text-slate-500">{type === "summary" ? "6 sections" : "1 sheet"}</span>
              </div>
              <ul className="space-y-2.5 p-5">
                {(type === "summary" ? SUMMARY_CONTENTS : RESPONSE_CONTENTS).map((line) => (
                  <li key={line} className="flex items-start gap-2.5 text-[12.5px] leading-relaxed text-slate-400">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300/80" /> {line}
                  </li>
                ))}
              </ul>
            </section>
          </Reveal>

          <Reveal delay={0.16}>
            <section className="glass overflow-hidden rounded-3xl">
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
                <h3 className="flex items-center gap-2 font-display text-[14.5px] font-semibold text-white">
                  <History className="h-4 w-4 text-cyan-300" /> Recent exports
                </h3>
                <Pill tone="default">{recentExports.length}</Pill>
              </div>
              {recentExports.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <span className="mx-auto grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-slate-400">
                    <FileDown className="h-4.5 w-4.5" />
                  </span>
                  <p className="mt-3 text-[13px] font-medium text-slate-200">No exports yet</p>
                  <p className="mt-1 text-[12px] leading-relaxed text-slate-500">Generate your first report and it will be logged here with who exported it and when.</p>
                </div>
              ) : (
                <ul className="divide-y divide-white/[0.05]">
                  {recentExports.map((ex) => {
                    const fmt = (ex.meta.format ?? "").toLowerCase();
                    const badge = fmt === "pdf" ? "border-rose-400/25 bg-rose-500/10 text-rose-200" : fmt === "xlsx" ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-200" : fmt === "csv" ? "border-sky-400/25 bg-sky-500/10 text-sky-200" : "border-white/10 bg-white/[0.04] text-slate-300";
                    return (
                      <li key={ex.id} className="flex items-start gap-3 px-5 py-3">
                        <span className={cn("mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border text-[10px] font-bold uppercase", badge)}>
                          {fmt ? fmt.slice(0, 3) : <FileText className="h-3.5 w-3.5" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12.5px] font-medium text-slate-100">
                            {ex.action === "Exported analytics report" ? "Analytics summary" : ex.meta.title || "Response export"}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {ex.actorName}
                            {typeof ex.meta.rows === "number" ? ` · ${ex.meta.rows} row${ex.meta.rows === 1 ? "" : "s"}` : ""}
                            {ex.meta.type === "project" ? "" : ""}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] text-slate-500" title={formatDateTime(ex.createdAt)}>{timeAgo(ex.createdAt)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </Reveal>
        </div>
      </form>

      {forms.length === 0 ? (
        <div className="glass mt-5 rounded-3xl">
          <EmptyState
            icon={FileText}
            title="No feedback forms exist yet"
            description="Reports are built from real responses. Publish a feedback form first, then come back to export insights."
            action={
              <Link href="/admin/feedback" className="btn btn-primary btn-sm">
                <Rocket className="h-4 w-4" /> Create a feedback form
              </Link>
            }
          />
        </div>
      ) : null}
    </div>
  );
}
