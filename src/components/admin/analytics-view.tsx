"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Bell,
  CalendarDays,
  Clock,
  FileDown,
  FileText,
  Filter,
  Gauge,
  GraduationCap,
  Hourglass,
  Inbox,
  Layers,
  MessageSquareText,
  RefreshCw,
  RotateCcw,
  Send,
  Star,
  Target,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  X,
  Zap,
} from "lucide-react";
import { DistributionChart, DonutChart, HBarChart, LegendList, NpsGauge, ParticipationChart, TrendChart } from "@/components/charts/charts";
import { AnimatedCounter, Stagger, StaggerItem } from "@/components/ui/effects";
import { EmptyState, ProgressBar, StatusBadge } from "@/components/ui/misc";
import { useToast } from "@/components/providers/toast-provider";
import { api, qs } from "@/lib/client";
import { cn, formatDateTime, formatPercent, formatRating, timeAgo, toDayInput } from "@/lib/utils";
import { CHART_COLORS, getTheme } from "@/lib/constants";
import type { AnalyticsData } from "@/lib/analytics";

export type AnalyticsOptions = {
  courses: { id: string; name: string; code: string }[];
  batches: { id: string; name: string; courseId: string }[];
  forms: { id: string; title: string }[];
};

type Preset = "7" | "30" | "90" | "custom";

const PRESETS: { key: Preset; label: string; days?: number }[] = [
  { key: "7", label: "7 days", days: 7 },
  { key: "30", label: "30 days", days: 30 },
  { key: "90", label: "90 days", days: 90 },
  { key: "custom", label: "Custom" },
];

function dayString(daysAgo: number) {
  return toDayInput(new Date(Date.now() - daysAgo * 86400000));
}

/* ---------------------------------- pieces --------------------------------- */

function DeltaBadge({ delta, kind }: { delta: number | null; kind: "pct" | "pt" }) {
  if (delta === null || !Number.isFinite(delta)) return null;
  const up = delta >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular",
        up ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-300" : "border-rose-400/20 bg-rose-500/10 text-rose-300",
      )}
      title="Compared with the preceding period of equal length"
    >
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {kind === "pct" ? `${up ? "+" : ""}${Math.round(delta * 100)}%` : `${up ? "+" : ""}${delta.toFixed(2)}`}
    </span>
  );
}

function KpiCard({
  label,
  value,
  icon: Icon,
  format = "int",
  hint,
  delta,
  deltaKind = "pct",
  accent = "violet",
  index = 0,
}: {
  label: string;
  value: number | null;
  icon: typeof Users;
  format?: "int" | "rating" | "percent";
  hint?: string;
  delta?: number | null;
  deltaKind?: "pct" | "pt";
  accent?: "violet" | "sky" | "cyan" | "amber" | "emerald" | "rose";
  index?: number;
}) {
  const accents: Record<string, { icon: string; glow: string; text: string }> = {
    violet: { icon: "from-violet-500/30 to-indigo-500/5 text-violet-200 border-violet-300/20", glow: "bg-violet-500/15", text: "text-violet-200" },
    sky: { icon: "from-sky-500/30 to-blue-500/5 text-sky-200 border-sky-300/20", glow: "bg-sky-500/15", text: "text-sky-200" },
    cyan: { icon: "from-cyan-500/30 to-teal-500/5 text-cyan-200 border-cyan-300/20", glow: "bg-cyan-500/15", text: "text-cyan-200" },
    amber: { icon: "from-amber-500/30 to-orange-500/5 text-amber-200 border-amber-300/20", glow: "bg-amber-500/15", text: "text-amber-200" },
    emerald: { icon: "from-emerald-500/30 to-teal-500/5 text-emerald-200 border-emerald-300/20", glow: "bg-emerald-500/15", text: "text-emerald-200" },
    rose: { icon: "from-rose-500/30 to-pink-500/5 text-rose-200 border-rose-300/20", glow: "bg-rose-500/15", text: "text-rose-200" },
  };
  const a = accents[accent] ?? accents.violet;
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="glass gradient-ring group relative overflow-hidden rounded-2xl p-5 transition-transform duration-300 hover:-translate-y-0.5"
    >
      <div className={cn("pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full blur-2xl transition-opacity duration-300 group-hover:opacity-100 opacity-60", a.glow)} />
      <div className="relative flex items-start justify-between gap-2">
        <span className={cn("grid h-10 w-10 place-items-center rounded-xl border bg-gradient-to-br", a.icon)}>
          <Icon className="h-[18px] w-[18px]" />
        </span>
        {delta !== undefined ? <DeltaBadge delta={delta} kind={deltaKind} /> : null}
      </div>
      <p className={cn("relative mt-4 font-display text-[28px] font-bold leading-none tracking-tight text-white", a.text)}>
        {value === null || value === undefined ? (
          "—"
        ) : format === "percent" ? (
          <AnimatedCounter value={value * 100} decimals={1} suffix="%" duration={1.4} />
        ) : format === "rating" ? (
          <AnimatedCounter value={value} decimals={2} duration={1.4} />
        ) : (
          <AnimatedCounter value={value} duration={1.4} />
        )}
      </p>
      <p className="relative mt-2 text-[13px] font-medium text-slate-300">{label}</p>
      {hint ? <p className="relative mt-0.5 text-[11px] text-slate-500">{hint}</p> : null}
    </motion.div>
  );
}

function Panel({
  title,
  subtitle,
  icon: Icon,
  action,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  icon?: typeof Users;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("glass flex flex-col rounded-2xl p-5", className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {Icon ? (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-violet-200">
              <Icon className="h-4 w-4" />
            </span>
          ) : null}
          <div>
            <h3 className="font-display text-[15px] font-semibold text-white">{title}</h3>
            {subtitle ? <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p> : null}
          </div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="flex-1">{children}</div>
    </div>
  );
}

function Stars({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs text-slate-500">—</span>;
  const full = Math.round(value);
  return (
    <span className="inline-flex items-center gap-1">
      <span className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} className={cn("h-3.5 w-3.5", n <= full ? "fill-amber-300 text-amber-300" : "text-slate-700")} />
        ))}
      </span>
      <span className="tabular text-xs font-semibold text-slate-200">{value.toFixed(2)}</span>
    </span>
  );
}

/* ================================ main view ================================ */

export function AnalyticsView({
  initial,
  mode,
  options,
}: {
  initial: AnalyticsData;
  mode: "overview" | "analytics";
  options?: AnalyticsOptions;
}) {
  const toast = useToast();
  const [data, setData] = useState<AnalyticsData>(initial);
  const [preset, setPreset] = useState<Preset>("30");
  const [from, setFrom] = useState(toDayInput(new Date(initial.range.from)));
  const [to, setTo] = useState(toDayInput(new Date(initial.range.to)));
  const [courseId, setCourseId] = useState("");
  const [batchId, setBatchId] = useState("");
  const [formId, setFormId] = useState("");
  const [loading, setLoading] = useState(false);
  const full = mode === "analytics";

  const load = useCallback(
    async (next: { from?: string; to?: string; courseId?: string; batchId?: string; formId?: string }) => {
      setLoading(true);
      try {
        const res = await api<AnalyticsData>(
          `/api/admin/analytics${qs({
            from: next.from,
            to: next.to,
            courseId: next.courseId,
            batchId: next.batchId,
            formId: next.formId,
          })}`,
        );
        setData(res);
      } catch (e) {
        toast.error("Could not load analytics", (e as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [toast],
  );

  const applyPreset = (p: Preset) => {
    setPreset(p);
    if (p === "custom") return;
    const days = PRESETS.find((x) => x.key === p)?.days ?? 30;
    const nextTo = toDayInput(new Date());
    const nextFrom = dayString(days - 1);
    setFrom(nextFrom);
    setTo(nextTo);
    void load({ from: nextFrom, to: nextTo, courseId, batchId, formId });
  };

  const applyCustom = () => {
    if (!from || !to) {
      toast.warning("Choose both dates", "Select a start and end date for the range.");
      return;
    }
    if (new Date(from) > new Date(to)) {
      toast.warning("Invalid range", "The start date must be before the end date.");
      return;
    }
    void load({ from, to, courseId, batchId, formId });
  };

  const resetFilters = () => {
    setCourseId("");
    setBatchId("");
    setFormId("");
    setPreset("30");
    const nextTo = toDayInput(new Date());
    const nextFrom = dayString(29);
    setFrom(nextFrom);
    setTo(nextTo);
    void load({ from: nextFrom, to: nextTo });
  };

  const batches = useMemo(() => (options?.batches ?? []).filter((b) => !courseId || b.courseId === courseId), [options?.batches, courseId]);

  const k = data.kpis;
  const distTotal = data.distribution.reduce((s, d) => s + d.count, 0);
  const sentimentTotal = data.sentiment.positive + data.sentiment.neutral + data.sentiment.negative;
  const sentimentData = [
    { name: "Positive (4–5★)", value: data.sentiment.positive, color: "#a78bfa" },
    { name: "Neutral (3★)", value: data.sentiment.neutral, color: "#22d3ee" },
    { name: "Negative (1–2★)", value: data.sentiment.negative, color: "#fb7185" },
  ];
  const expectedForms = data.formPerformance.filter((f) => f.status !== "DRAFT");
  const participationData = expectedForms
    .slice()
    .sort((a, b) => b.participation - a.participation)
    .slice(0, 7)
    .map((f) => ({ name: f.title.length > 26 ? f.title.slice(0, 25) + "…" : f.title, participation: f.participation, avgRating: f.avgRating }));
  const rangeLabel = `${formatDateTime(data.range.from).split(",")[0]} – ${formatDateTime(data.range.to).split(",")[0]}`;

  return (
    <div className="space-y-5">
      {/* ------------------------------ filter bar ------------------------------ */}
      <div className="glass sticky top-[76px] z-20 flex flex-col gap-3 rounded-2xl p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                onClick={() => applyPreset(p.key)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                  preset === p.key ? "bg-gradient-to-r from-violet-500 to-indigo-500 text-white shadow-lg shadow-violet-500/25" : "text-slate-400 hover:text-white",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <AnimatePresence initial={false}>
            {preset === "custom" ? (
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                className="flex items-center gap-1.5 overflow-hidden"
              >
                <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="input-base !w-auto !py-1.5 text-xs" aria-label="From date" />
                <span className="text-xs text-slate-500">to</span>
                <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="input-base !w-auto !py-1.5 text-xs" aria-label="To date" />
                <button onClick={applyCustom} className="btn btn-primary btn-sm">
                  Apply
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>
          <span className="hidden items-center gap-1.5 text-[11px] text-slate-500 xl:inline-flex">
            <CalendarDays className="h-3.5 w-3.5" /> {rangeLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {full && options ? (
            <>
              <select
                value={courseId}
                onChange={(e) => {
                  const v = e.target.value;
                  setCourseId(v);
                  const nextBatch = v && batchId && !options.batches.some((b) => b.id === batchId && b.courseId === v) ? "" : batchId;
                  if (nextBatch !== batchId) setBatchId(nextBatch);
                  void load({ from, to, courseId: v, batchId: nextBatch, formId });
                }}
                className="input-base !w-auto !py-2 text-xs"
                aria-label="Filter by course"
              >
                <option value="">All courses</option>
                {options.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.name}
                  </option>
                ))}
              </select>
              <select
                value={batchId}
                onChange={(e) => {
                  setBatchId(e.target.value);
                  void load({ from, to, courseId, batchId: e.target.value, formId });
                }}
                className="input-base !w-auto !py-2 text-xs"
                aria-label="Filter by batch"
              >
                <option value="">All batches</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select
                value={formId}
                onChange={(e) => {
                  setFormId(e.target.value);
                  void load({ from, to, courseId, batchId, formId: e.target.value });
                }}
                className="input-base !max-w-[190px] !w-auto !py-2 text-xs"
                aria-label="Filter by form"
              >
                <option value="">All forms</option>
                {options.forms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title}
                  </option>
                ))}
              </select>
            </>
          ) : null}
          <button
            onClick={() => void load({ from, to, courseId, batchId, formId })}
            disabled={loading}
            className="btn btn-ghost btn-sm btn-icon"
            title="Refresh analytics"
            aria-label="Refresh analytics"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </button>
          {full ? (
            <button onClick={resetFilters} className="btn btn-ghost btn-sm" title="Reset filters">
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          ) : null}
        </div>
      </div>

      <div className={cn("space-y-5 transition-opacity duration-300", loading && "opacity-60")} aria-busy={loading}>
        {/* --------------------------------- KPIs -------------------------------- */}
        <Stagger className="grid grid-cols-2 gap-3.5 lg:grid-cols-3 xl:grid-cols-6" amount={0.05}>
          <KpiCard index={0} label="Total Students" value={k.totalStudents} icon={Users} hint="Active learners in scope" accent="violet" />
          <KpiCard index={1} label="Active Feedback Forms" value={k.activeForms} icon={FileText} hint="Live & accepting responses" accent="sky" />
          <KpiCard
            index={2}
            label="Total Responses"
            value={k.totalResponses}
            icon={MessageSquareText}
            hint="Submitted in selected period"
            delta={k.deltas.responses}
            accent="cyan"
          />
          <KpiCard index={3} label="Pending Responses" value={k.pendingResponses} icon={Hourglass} hint="Awaiting student input" accent="amber" />
          <KpiCard
            index={4}
            label="Avg Rating"
            value={k.avgRating}
            icon={Star}
            format="rating"
            hint="Normalised across ratings, out of 5"
            delta={k.deltas.rating}
            deltaKind="pt"
            accent="rose"
          />
          <KpiCard index={5} label="Participation Rate" value={k.participationRate} icon={Target} format="percent" hint={`${k.submittedAllTime} all-time submissions`} accent="emerald" />
        </Stagger>

        {/* --------------------------- trend + distribution --------------------- */}
        <div className="grid gap-4 lg:grid-cols-12">
          <Panel
            title="Submission trend"
            subtitle="Daily submitted responses with average rating overlay"
            icon={TrendingUp}
            className="lg:col-span-8"
            action={
              <div className="hidden items-center gap-4 text-[11px] text-slate-500 sm:flex">
                <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-violet-400" /> Submissions</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-cyan-300" /> Avg rating</span>
              </div>
            }
          >
            <TrendChart data={data.trend} height={full ? 300 : 270} />
            <div className="mt-3 grid grid-cols-3 gap-3 border-t border-white/[0.06] pt-3.5 text-center">
              <div>
                <p className="font-display text-lg font-bold text-white">
                  <AnimatedCounter value={k.avgTimeSecs ?? 0} suffix={k.avgTimeSecs ? "s" : ""} duration={1.2} />
                </p>
                <p className="text-[11px] text-slate-500">{k.avgTimeSecs ? "Avg completion time" : "Completion time not tracked yet"}</p>
              </div>
              <div>
                <p className="font-display text-lg font-bold text-white">
                  <AnimatedCounter value={k.expectedResponses} duration={1.2} />
                </p>
                <p className="text-[11px] text-slate-500">Total expected responses</p>
              </div>
              <div>
                <p className="font-display text-lg font-bold text-white">
                  <AnimatedCounter value={k.promoters + k.passives + k.detractors} duration={1.2} />
                </p>
                <p className="text-[11px] text-slate-500">Rated responses analysed</p>
              </div>
            </div>
          </Panel>

          <Panel title="Rating distribution" subtitle={`${distTotal} rated submission${distTotal === 1 ? "" : "s"} in period`} icon={Star} className="lg:col-span-4">
            <DistributionChart data={data.distribution} height={218} />
            <div className="mt-3 space-y-1.5 border-t border-white/[0.06] pt-3">
              {data.distribution
                .slice()
                .reverse()
                .map((d, i) => (
                  <div key={d.rating} className="flex items-center gap-2 text-xs">
                    <span className="flex w-16 items-center gap-1 text-slate-400">
                      {d.rating} <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                    </span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{
                          width: `${distTotal ? (d.count / Math.max(...data.distribution.map((x) => x.count), 1)) * 100 : 0}%`,
                          background: CHART_COLORS[4 - d.rating] ?? CHART_COLORS[i],
                        }}
                      />
                    </div>
                    <span className="w-20 text-right tabular text-[11px] text-slate-400">
                      {d.count} · {distTotal ? formatPercent(d.count / distTotal) : "0%"}
                    </span>
                  </div>
                ))}
            </div>
          </Panel>
        </div>

        {/* --------------------------- performance row --------------------------- */}
        <div className="grid gap-4 lg:grid-cols-12">
          <Panel
            title="Course performance"
            subtitle={full ? "Participation, response volume and rating by course" : "Participation rate by course (%)"}
            icon={GraduationCap}
            className="lg:col-span-5"
            action={
              full ? (
                <Link href="/admin/courses" className="text-[11px] font-medium text-violet-300 hover:text-violet-200">
                  Manage courses →
                </Link>
              ) : undefined
            }
          >
            {data.coursePerformance.length === 0 ? (
              <EmptyState icon={GraduationCap} title="No courses in scope" description="Add courses and map students to see performance here." />
            ) : full ? (
              <div className="space-y-3.5">
                {data.coursePerformance
                  .slice()
                  .sort((a, b) => b.participation - a.participation)
                  .map((c) => (
                    <div key={c.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-white">
                            <span className="mr-1.5 rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-bold text-violet-200">{c.code}</span>
                            {c.name}
                          </p>
                          <p className="mt-1 truncate text-[11px] text-slate-500">
                            {c.faculty} · {c.students} students · {c.responses} responses
                          </p>
                        </div>
                        <Stars value={c.avgRating} />
                      </div>
                      <div className="mt-2.5 flex items-center gap-2.5">
                        <ProgressBar value={c.participation * 100} className="flex-1" />
                        <span className="w-10 text-right tabular text-[11px] font-semibold text-slate-300">{formatPercent(c.participation)}</span>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <HBarChart
                data={data.coursePerformance.map((c) => ({ name: c.code || c.name, value: Math.round(c.participation * 100) }))}
                height={Math.max(220, data.coursePerformance.length * 42)}
                color="#a78bfa"
                unit="%"
                maxValue={100}
              />
            )}
          </Panel>

          <Panel title="Sentiment split" subtitle="Derived from each response's average rating" icon={Zap} className="lg:col-span-4">
            <div className="grid items-center gap-4 sm:grid-cols-[170px_1fr] lg:grid-cols-1 xl:grid-cols-[170px_1fr]">
              <DonutChart data={sentimentData} centerValue={sentimentTotal ? formatPercent(k.positiveRate) : "—"} centerLabel="Positive" height={190} />
              <div className="space-y-3">
                <LegendList
                  items={sentimentData.map((s) => ({
                    name: s.name,
                    value: `${s.value}${sentimentTotal ? ` · ${formatPercent(s.value / sentimentTotal)}` : ""}`,
                    color: s.color,
                  }))}
                />
                <p className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
                  <span className="font-semibold text-slate-300">{k.positiveRate ? formatPercent(k.positiveRate) : "0%"}</span> of rated
                  responses in this period are positive (4★ and above).
                </p>
              </div>
            </div>
          </Panel>

          <Panel title="Net Promoter Score" subtitle="Promoters minus detractors" icon={Gauge} className="lg:col-span-3">
            <NpsGauge score={k.npsScore} />
            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-4 text-center">
              {[
                { label: "Promoters", value: k.promoters, color: "text-emerald-300" },
                { label: "Passives", value: k.passives, color: "text-cyan-300" },
                { label: "Detractors", value: k.detractors, color: "text-rose-300" },
              ].map((n) => (
                <div key={n.label}>
                  <p className={cn("font-display text-lg font-bold tabular", n.color)}>{n.value}</p>
                  <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">{n.label}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-center text-[11px] leading-relaxed text-slate-500">
              {k.npsScore === null
                ? "NPS appears once responses with ratings are submitted."
                : k.npsScore >= 50
                  ? "Excellent — students are actively recommending the experience."
                  : k.npsScore >= 0
                    ? "Healthy — more promoters than detractors."
                    : "Needs attention — more detractors than promoters."}
            </p>
          </Panel>
        </div>

        {/* --------------------------- overview extras --------------------------- */}
        {!full ? (
          <div className="grid gap-4 lg:grid-cols-12">
            <Panel
              title="Recent responses"
              subtitle="Latest submitted feedback across all forms"
              icon={MessageSquareText}
              className="lg:col-span-7"
              action={
                <Link href="/admin/responses" className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-300 hover:text-violet-200">
                  View all <ArrowRight className="h-3 w-3" />
                </Link>
              }
            >
              {data.recent.length === 0 ? (
                <EmptyState icon={Inbox} title="No responses yet" description="Publish a form to start collecting feedback." />
              ) : (
                <ul className="divide-y divide-white/[0.05]">
                  {data.recent.slice(0, 6).map((r) => (
                    <li key={r.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                      <span
                        className={cn(
                          "grid h-9 w-9 shrink-0 place-items-center rounded-xl border text-[11px] font-bold",
                          r.anonymous
                            ? "border-white/10 bg-white/[0.04] text-slate-400"
                            : "border-violet-300/20 bg-gradient-to-br from-violet-500/30 to-indigo-500/10 text-violet-100",
                        )}
                      >
                        {r.anonymous ? <GraduationCap className="h-4 w-4" /> : r.studentName.split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-slate-100">
                          {r.anonymous ? "Anonymous student" : r.studentName}
                          {r.course ? <span className="ml-1.5 rounded-md bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-slate-400">{r.course}</span> : null}
                        </p>
                        <p className="truncate text-[11.5px] text-slate-500">{r.formTitle}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {r.avgRating !== null ? (
                            <>
                              <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                              <span className="tabular text-[13px] font-bold text-white">{r.avgRating.toFixed(2)}</span>
                            </>
                          ) : (
                            <span className="text-[11px] text-slate-600">No rating</span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[10.5px] text-slate-500">{timeAgo(r.submittedAt)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <div className="grid gap-4 lg:col-span-5">
              <Panel title="Form participation" subtitle="Submitted vs. expected audience" icon={Target}>
                {participationData.length === 0 ? (
                  <EmptyState icon={FileText} title="No published forms" description="Publish your first feedback form to track participation." />
                ) : (
                  <ParticipationChart data={participationData} height={Math.max(170, participationData.length * 34)} />
                )}
              </Panel>

              <div className="glass rounded-2xl p-5">
                <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Quick actions</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { href: "/admin/feedback", label: "New feedback form", icon: FileText, tint: "text-violet-200" },
                    { href: "/admin/students", label: "Add or import students", icon: UserPlus, tint: "text-sky-200" },
                    { href: "/admin/reports", label: "Export a report", icon: FileDown, tint: "text-cyan-200" },
                    { href: "/admin/notifications", label: "Send announcement", icon: Send, tint: "text-amber-200" },
                  ].map((q) => (
                    <Link
                      key={q.href}
                      href={q.href}
                      className="group flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5 text-xs font-medium text-slate-300 transition hover:border-violet-400/30 hover:bg-violet-500/10 hover:text-white"
                    >
                      <q.icon className={cn("h-4 w-4 shrink-0", q.tint)} />
                      <span className="flex-1">{q.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-600 transition group-hover:text-violet-300" />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* --------------------------- analytics extras -------------------------- */}
        {full ? (
          <>
            {/* deep metrics strip */}
            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              {[
                { label: "Positive sentiment", value: formatPercent(k.positiveRate), sub: `${k.promoters + k.passives + k.detractors} rated responses`, icon: Zap, tint: "text-emerald-300" },
                { label: "Neutral responses", value: formatPercent(k.neutralRate), sub: "Rated 3 out of 5", icon: BarChart3, tint: "text-cyan-300" },
                { label: "Negative responses", value: formatPercent(k.negativeRate), sub: "Rated 2 or below", icon: TrendingDown, tint: "text-rose-300" },
                { label: "Avg completion time", value: k.avgTimeSecs ? `${Math.round(k.avgTimeSecs)}s` : "—", sub: "From start to submission", icon: Clock, tint: "text-amber-300" },
              ].map((m) => (
                <div key={m.label} className="glass flex items-center gap-3.5 rounded-2xl p-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04]">
                    <m.icon className={cn("h-[18px] w-[18px]", m.tint)} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-xl font-bold text-white">{m.value}</p>
                    <p className="truncate text-[12px] font-medium text-slate-300">{m.label}</p>
                    <p className="truncate text-[10.5px] text-slate-500">{m.sub}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-12">
              <Panel title="Batch comparison" subtitle="Participation and rating by batch" icon={Layers} className="lg:col-span-7">
                {data.batchComparison.length === 0 ? (
                  <EmptyState icon={Layers} title="No batches found" description="Create batches under your courses to compare cohorts." />
                ) : (
                  <div className="table-responsive -mx-2 overflow-x-auto">
                    <table className="table-base min-w-[560px]">
                      <thead>
                        <tr>
                          <th>Batch</th>
                          <th>Course</th>
                          <th className="text-right">Students</th>
                          <th className="text-right">Responses</th>
                          <th>Avg rating</th>
                          <th className="w-[150px]">Participation</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.batchComparison.map((b) => (
                          <tr key={b.id}>
                            <td className="font-medium text-slate-100">{b.name}</td>
                            <td className="text-slate-400">{b.course}</td>
                            <td className="tabular text-right text-slate-300">{b.students}</td>
                            <td className="tabular text-right text-slate-300">{b.responses}</td>
                            <td>
                              <Stars value={b.avgRating} />
                            </td>
                            <td>
                              <div className="flex items-center gap-2">
                                <ProgressBar value={b.participation * 100} className="flex-1" />
                                <span className="w-10 text-right tabular text-xs text-slate-300">{formatPercent(b.participation)}</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>

              <Panel title="Faculty performance" subtitle="Average rating per faculty & course" icon={Award} className="lg:col-span-5">
                {data.facultyPerformance.length === 0 ? (
                  <EmptyState icon={Award} title="No faculty data yet" description="Assign faculty to courses and collect rated responses." />
                ) : (
                  <ul className="space-y-2.5">
                    {data.facultyPerformance.slice(0, 8).map((f) => (
                      <li key={`${f.faculty}-${f.course}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-slate-100">{f.faculty}</p>
                          <p className="truncate text-[11px] text-slate-500">
                            {f.course} · {f.responses} response{f.responses === 1 ? "" : "s"} from {f.students} students
                          </p>
                        </div>
                        <Stars value={f.avgRating} />
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>

            <Panel title="Question-level analysis" subtitle="Average score per question across submitted responses in the selected period" icon={BarChart3}>
              {data.questionAnalysis.length === 0 ? (
                <EmptyState icon={BarChart3} title="No rated answers yet" description="Question analytics appear once rating questions receive responses." />
              ) : (
                <div className="-mx-2 overflow-x-auto">
                  <table className="table-base min-w-[760px]">
                    <thead>
                      <tr>
                        <th className="w-[38%]">Question</th>
                        <th>Form</th>
                        <th className="text-right">Responses</th>
                        <th className="text-right">Average</th>
                        <th className="w-[24%]">Normalised score (/5)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.questionAnalysis.slice(0, 14).map((q) => (
                        <tr key={q.id}>
                          <td>
                            <p className="line-clamp-2 max-w-sm text-[13px] font-medium text-slate-100">{q.title}</p>
                            <span className="mt-1 inline-block rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                              max {q.max}
                            </span>
                          </td>
                          <td className="max-w-[180px] truncate text-xs text-slate-400">{q.formTitle}</td>
                          <td className="tabular text-right text-slate-300">{q.responses}</td>
                          <td className="tabular text-right font-semibold text-white">{q.avg !== null ? formatRating(q.avg) : "—"}</td>
                          <td>
                            <div className="flex items-center gap-2.5">
                              <ProgressBar value={q.avgNormalized !== null ? (q.avgNormalized / 5) * 100 : 0} className="flex-1" />
                              <span className="w-9 text-right tabular text-xs font-semibold text-slate-200">{formatRating(q.avgNormalized)}</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {data.questionAnalysis.length > 14 ? (
                    <p className="px-3 pt-3 text-[11px] text-slate-500">Showing the top 14 of {data.questionAnalysis.length} analysed questions.</p>
                  ) : null}
                </div>
              )}
            </Panel>

            <Panel title="Form performance" subtitle="Audience, submissions, drafts and participation per form" icon={FileText}>
              {data.formPerformance.length === 0 ? (
                <EmptyState icon={FileText} title="No forms yet" description="Create a feedback form to see its performance." />
              ) : (
                <div className="-mx-2 overflow-x-auto">
                  <table className="table-base min-w-[820px]">
                    <thead>
                      <tr>
                        <th>Form</th>
                        <th>Status</th>
                        <th className="text-right">Expected</th>
                        <th className="text-right">Submitted</th>
                        <th className="text-right">In progress</th>
                        <th className="w-[170px]">Participation</th>
                        <th>Avg rating</th>
                        <th>Deadline</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.formPerformance.map((f) => (
                        <tr key={f.id}>
                          <td>
                            <p className="max-w-[260px] truncate text-[13px] font-medium text-slate-100">{f.title}</p>
                            {f.anonymous ? <span className="text-[10.5px] text-slate-500">Anonymous responses</span> : null}
                          </td>
                          <td>
                            <StatusBadge status={f.status} />
                          </td>
                          <td className="tabular text-right text-slate-300">{f.expected}</td>
                          <td className="tabular text-right font-semibold text-white">{f.submitted}</td>
                          <td className="tabular text-right text-slate-400">{f.draft}</td>
                          <td>
                            <div className="flex items-center gap-2">
                              <ProgressBar value={f.participation * 100} className="flex-1" />
                              <span className="w-10 text-right tabular text-xs text-slate-300">{formatPercent(f.participation)}</span>
                            </div>
                          </td>
                          <td>
                            <Stars value={f.avgRating} />
                          </td>
                          <td className="whitespace-nowrap text-xs text-slate-400">{f.deadline ? formatDateTime(f.deadline).split(",")[0] : "No deadline"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <Panel
              title="Latest responses in scope"
              subtitle="Most recent submissions that match the current filters"
              icon={Inbox}
              action={
                <Link href="/admin/responses" className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-300 hover:text-violet-200">
                  Open response explorer <ArrowRight className="h-3 w-3" />
                </Link>
              }
            >
              {data.recent.length === 0 ? (
                <EmptyState icon={Inbox} title="No responses in this period" description="Try widening the date range or clearing filters." />
              ) : (
                <div className="-mx-2 overflow-x-auto">
                  <table className="table-base min-w-[640px]">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Form</th>
                        <th>Course</th>
                        <th>Submitted</th>
                        <th className="text-right">Avg rating</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recent.slice(0, 8).map((r) => (
                        <tr key={r.id}>
                          <td className="font-medium text-slate-100">{r.anonymous ? "Anonymous student" : r.studentName}</td>
                          <td className="max-w-[260px] truncate text-slate-400">{r.formTitle}</td>
                          <td className="text-slate-400">{r.course ?? "—"}</td>
                          <td className="whitespace-nowrap text-xs text-slate-400">{timeAgo(r.submittedAt)}</td>
                          <td className="text-right">
                            {r.avgRating !== null ? (
                              <span className="inline-flex items-center gap-1 tabular text-sm font-semibold text-white">
                                <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" /> {r.avgRating.toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-500">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </>
        ) : null}
      </div>
    </div>
  );
}

/** Extra hint shown in the analytics page header. */
export function AnalyticsFootnote() {
  const t = getTheme("violet");
  return (
    <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
      <Filter className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: t.accent }} />
      All figures are aggregated live from PostgreSQL on every request. Rating questions are normalised to a five-point scale, and
      deltas compare the selected period with the preceding window of equal length.
    </p>
  );
}
