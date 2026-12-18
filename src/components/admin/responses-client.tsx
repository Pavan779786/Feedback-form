"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileDown,
  FileSpreadsheet,
  FileText,
  Filter,
  Inbox,
  Loader2,
  Lock,
  MessageSquareText,
  RefreshCw,
  RotateCcw,
  Search,
  Star,
  Timer,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/shell";
import { Modal, ConfirmDialog } from "@/components/ui/overlays";
import { EmptyState, Pagination, TableSkeleton } from "@/components/ui/misc";
import { AnimatedCounter } from "@/components/ui/effects";
import { useToast } from "@/components/providers/toast-provider";
import { api, qs, triggerDownload } from "@/lib/client";
import { cn, formatDateTime, formatPercent, formatRating, timeAgo, toDayInput } from "@/lib/utils";
import { questionTypeLabel } from "@/lib/constants";
import type { ResponseDetail, ResponseRow } from "@/lib/types";

type FormOpt = { id: string; title: string };
type CourseOpt = { id: string; name: string; code: string };
type BatchOpt = { id: string; name: string; courseId: string };

type ListResponse = { rows: ResponseRow[]; total: number; page: number; pageSize: number; pageCount: number };

type Overview = { total: number; submitted: number; inProgress: number; avgRating: number | null };

const STATUS_OPTIONS: { value: "ALL" | "SUBMITTED" | "IN_PROGRESS"; label: string }[] = [
  { value: "ALL", label: "All statuses" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "IN_PROGRESS", label: "In progress" },
];

const SORT_OPTIONS: { value: "recent" | "oldest" | "rating"; label: string }[] = [
  { value: "recent", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "rating", label: "Highest rating" },
];

function duration(secs: number | null) {
  if (secs === null || secs === undefined) return "—";
  if (secs < 60) return `${secs}s`;
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  if (m < 60) return `${m}m ${s}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

function KpiCard({ label, value, hint, icon: Icon, tone, decimals = 0 }: { label: string; value: number; hint: string; icon: typeof Users; tone: string; decimals?: number }) {
  return (
    <div className="glass flex items-center gap-3.5 rounded-2xl p-4">
      <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl border", tone)}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="font-display text-[26px] font-bold leading-none tracking-tight text-white tabular">
          <AnimatedCounter value={value} decimals={decimals} />
        </p>
        <p className="mt-1.5 truncate text-[12.5px] font-medium text-slate-300">{label}</p>
        <p className="truncate text-[11px] text-slate-500">{hint}</p>
      </div>
    </div>
  );
}

/* ------------------------------ Detail modal ------------------------------ */

function DetailModal({ id, onClose, onDelete }: { id: string | null; onClose: () => void; onDelete: (r: ResponseDetail) => void }) {
  const [detail, setDetail] = useState<ResponseDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setDetail(null);
    api<{ response: ResponseDetail }>(`/api/admin/responses/${id}`)
      .then((res) => {
        if (!cancelled) setDetail(res.response);
      })
      .catch((e) => {
        if (!cancelled) setError((e as Error).message || "Could not load this response.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  return (
    <Modal
      open={!!id}
      onClose={onClose}
      title={detail ? detail.formTitle : "Response details"}
      description={detail ? `${detail.anonymous ? "Anonymous submission" : `${detail.studentName} · ${detail.rollNumber}`} · ${detail.status === "SUBMITTED" ? "Submitted" : "In progress"}` : "Loading response..."}
      size="lg"
      accent="#8b5cf6"
      footer={
        detail ? (
          <>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => onDelete(detail)}>
              <Trash2 className="h-3.5 w-3.5" /> Delete response
            </button>
            <span className="flex-1" />
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Close</button>
          </>
        ) : null
      }
    >
      {loading ? (
        <div className="space-y-3">
          <div className="skeleton h-20 w-full" />
          <div className="skeleton h-14 w-full" />
          <div className="skeleton h-14 w-full" />
          <div className="skeleton h-24 w-full" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-400/25 bg-rose-500/10 px-4 py-6 text-center">
          <p className="text-[13px] font-medium text-rose-200">{error}</p>
          <button onClick={onClose} className="btn btn-ghost btn-sm mt-3">Close</button>
        </div>
      ) : detail ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Status", value: detail.status === "SUBMITTED" ? "Submitted" : "In progress", tone: detail.status === "SUBMITTED" ? "text-emerald-300" : "text-amber-300" },
              { label: "Avg rating", value: detail.averageRating !== null ? `${formatRating(detail.averageRating, 2)} / 5` : "—", tone: "text-amber-200" },
              { label: "Time spent", value: duration(detail.timeSpentSecs), tone: "text-cyan-200" },
              { label: "Answers", value: String(detail.answersCount), tone: "text-violet-200" },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{s.label}</p>
                <p className={cn("mt-1.5 font-display text-[17px] font-bold leading-none", s.tone)}>{s.value}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-1.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-[12px] text-slate-400">
            {detail.anonymous ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-200"><Lock className="h-3.5 w-3.5" /> Anonymous form - identity is never stored with the answers</span>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> {detail.studentName}</span>
                <span className="inline-flex items-center gap-1.5 font-mono">{detail.rollNumber}</span>
                {detail.courseCode ? <span>{detail.courseCode}</span> : null}
                {detail.batchName ? <span>{detail.batchName}</span> : null}
              </>
            )}
            <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> Started {formatDateTime(detail.startedAt)}</span>
            {detail.submittedAt ? <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5" /> Submitted {formatDateTime(detail.submittedAt)}</span> : null}
          </div>

          <div>
            <h4 className="mb-2.5 text-[12px] font-semibold uppercase tracking-wider text-slate-400">Answers</h4>
            {detail.answers.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-[12.5px] text-slate-500">
                No answers have been saved for this response yet. The student started this form but hasn&apos;t answered any questions.
              </p>
            ) : (
              <ol className="space-y-2.5">
                {detail.answers.map((a, i) => (
                  <li key={a.questionId} className="rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3.5">
                    <div className="flex items-start gap-3">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-violet-300/20 bg-violet-500/10 text-[10.5px] font-bold text-violet-200 tabular">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-medium leading-snug text-slate-300">{a.questionTitle}</p>
                        <p className={cn("mt-1.5 whitespace-pre-line break-words text-[13.5px] leading-relaxed", a.answerText ? "text-white" : "text-slate-600 italic")}>
                          {a.answerText || "Not answered"}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-slate-400">{questionTypeLabel(a.questionType)}</span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

/* =============================== Main client ============================== */

export function ResponsesClient({
  forms,
  courses,
  batches,
  overview,
  initialFormId = "",
}: {
  forms: FormOpt[];
  courses: CourseOpt[];
  batches: BatchOpt[];
  overview: Overview;
  initialFormId?: string;
}) {
  const toast = useToast();

  const [rows, setRows] = useState<ResponseRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [formId, setFormId] = useState(initialFormId);
  const [status, setStatus] = useState<"ALL" | "SUBMITTED" | "IN_PROGRESS">("ALL");
  const [courseId, setCourseId] = useState("");
  const [batchId, setBatchId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<"recent" | "oldest" | "rating">("recent");

  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState<"csv" | "xlsx" | "pdf" | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const seqRef = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 320);
    return () => clearTimeout(t);
  }, [searchInput]);

  const filterParams = useMemo(
    () => ({ search, formId, status, courseId, batchId, from, to }),
    [search, formId, status, courseId, batchId, from, to],
  );

  const load = useCallback(
    async (silent = false) => {
      const seq = ++seqRef.current;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setListError(null);
      try {
        const res = await api<ListResponse>(`/api/admin/responses${qs({ ...filterParams, sort, page, pageSize })}`);
        if (seq !== seqRef.current) return;
        setRows(res.rows);
        setTotal(res.total);
        setPageCount(res.pageCount);
        if (res.page !== page) setPage(res.page);
      } catch (e) {
        if (seq !== seqRef.current) return;
        setListError((e as Error).message || "Could not load responses.");
      } finally {
        if (seq === seqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [filterParams, sort, page, pageSize],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const filterBatches = useMemo(() => (courseId ? batches.filter((b) => b.courseId === courseId) : batches), [batches, courseId]);
  const activeFilterCount = [search, formId, status !== "ALL" ? status : "", courseId, batchId, from, to].filter(Boolean).length;
  const hasFilters = activeFilterCount > 0;

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setFormId("");
    setStatus("ALL");
    setCourseId("");
    setBatchId("");
    setFrom("");
    setTo("");
    setPage(1);
  };

  const exportData = (format: "csv" | "xlsx" | "pdf") => {
    if (exporting) return;
    setExporting(format);
    const url = `/api/admin/export${qs({ type: "responses", format, ...filterParams })}`;
    triggerDownload(url);
    const label = format === "csv" ? "CSV" : format === "xlsx" ? "Excel workbook" : "PDF report";
    toast.success(`Preparing ${label}`, hasFilters ? "Your current filters are applied to the export." : "Exporting every response in the database.");
    setTimeout(() => setExporting(null), 1400);
  };

  const requestDelete = (id: string, label: string) => setDeleteTarget({ id, label });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/api/admin/responses/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Response deleted", "The submission and its answers were permanently removed.");
      setDeleteTarget(null);
      if (detailId === deleteTarget.id) setDetailId(null);
      if (rows.length === 1 && page > 1) setPage((p) => p - 1);
      else void load(true);
    } catch (e) {
      toast.error("Could not delete response", (e as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  const onDetailDelete = (r: ResponseDetail) => {
    setDetailId(null);
    setDeleteTarget({ id: r.id, label: `${r.formTitle}${r.anonymous ? "" : ` · ${r.studentName}`}` });
  };

  const submittedShare = overview.total ? overview.submitted / overview.total : 0;

  return (
    <div>
      <AdminPageHeader
        eyebrow="Submissions"
        icon={MessageSquareText}
        title="Responses Explorer"
        description="Every saved submission and in-progress draft, exactly as stored. Filter by form, status, course, batch or date, open any response to read every answer, then export what you need."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
              {(
                [
                  { format: "csv" as const, label: "CSV", icon: FileText },
                  { format: "xlsx" as const, label: "Excel", icon: FileSpreadsheet },
                  { format: "pdf" as const, label: "PDF", icon: FileDown },
                ]
              ).map((f, i) => (
                <button
                  key={f.format}
                  onClick={() => exportData(f.format)}
                  disabled={exporting !== null}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-semibold text-slate-300 transition hover:bg-white/[0.07] hover:text-white disabled:opacity-50",
                    i > 0 && "border-l border-white/10",
                  )}
                  title={`Export ${hasFilters ? "filtered" : "all"} responses as ${f.label}`}
                >
                  {exporting === f.format ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <f.icon className="h-3.5 w-3.5" />}
                  {f.label}
                </button>
              ))}
            </div>
            <button onClick={() => void load(true)} disabled={refreshing} className="btn btn-ghost btn-sm" aria-label="Refresh responses">
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            </button>
          </div>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Total responses" value={overview.total} hint="Submitted + in-progress drafts" icon={Inbox} tone="border-violet-300/20 bg-violet-500/10 text-violet-200" />
        <KpiCard label="Submitted" value={overview.submitted} hint={`${formatPercent(submittedShare, 0)} of all responses`} icon={CheckCircle2} tone="border-emerald-300/20 bg-emerald-500/10 text-emerald-200" />
        <KpiCard label="In progress" value={overview.inProgress} hint="Saved drafts students can resume" icon={RotateCcw} tone="border-amber-300/20 bg-amber-500/10 text-amber-200" />
        <KpiCard label="Average rating" value={overview.avgRating ?? 0} decimals={2} hint={overview.avgRating !== null ? "Out of 5.00 across submitted responses" : "No rated submissions yet"} icon={Star} tone="border-amber-300/20 bg-amber-500/10 text-amber-200" />
      </div>

      <div className="glass overflow-hidden rounded-3xl">
        {/* Filter bar */}
        <div className="space-y-3 border-b border-white/[0.06] p-4">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search student, roll number, email or form..."
                className="input-base !py-2 pl-9 text-[13px]"
                aria-label="Search responses"
              />
              {searchInput ? (
                <button onClick={() => setSearchInput("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white" aria-label="Clear search">
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select value={formId} onChange={(e) => { setFormId(e.target.value); setPage(1); }} className="input-base !w-auto max-w-[230px] !py-2 text-[12.5px]" aria-label="Filter by form">
                <option value="">All forms</option>
                {forms.map((f) => (
                  <option key={f.id} value={f.id}>{f.title}</option>
                ))}
              </select>
              <select value={status} onChange={(e) => { setStatus(e.target.value as typeof status); setPage(1); }} className="input-base !w-auto !py-2 text-[12.5px]" aria-label="Filter by status">
                {STATUS_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
              <select value={sort} onChange={(e) => { setSort(e.target.value as typeof sort); setPage(1); }} className="input-base !w-auto !py-2 text-[12.5px]" aria-label="Sort responses">
                {SORT_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
              <button
                onClick={() => setShowFilters((v) => !v)}
                className={cn("btn btn-ghost btn-sm", showFilters && "!border-violet-300/35 !bg-violet-500/15 !text-violet-100")}
                aria-expanded={showFilters}
              >
                <Filter className="h-3.5 w-3.5" /> More filters
                {activeFilterCount > 0 ? <span className="rounded-full bg-violet-500/40 px-1.5 text-[10px] font-bold text-white">{activeFilterCount}</span> : null}
              </button>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {showFilters ? (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="grid gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3.5 sm:grid-cols-2 xl:grid-cols-5">
                  <div>
                    <label htmlFor="rf-course" className="label">Course</label>
                    <select id="rf-course" value={courseId} onChange={(e) => { setCourseId(e.target.value); setBatchId(""); setPage(1); }} className="input-base !py-2 text-[12.5px]">
                      <option value="">All courses</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>{c.code} · {c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="rf-batch" className="label">Batch</label>
                    <select id="rf-batch" value={batchId} onChange={(e) => { setBatchId(e.target.value); setPage(1); }} className="input-base !py-2 text-[12.5px]">
                      <option value="">All batches</option>
                      {filterBatches.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="rf-from" className="label">From date</label>
                    <input id="rf-from" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="input-base !py-2 text-[12.5px]" style={{ colorScheme: "dark" }} max={to || undefined} />
                  </div>
                  <div>
                    <label htmlFor="rf-to" className="label">To date</label>
                    <input id="rf-to" type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="input-base !py-2 text-[12.5px]" style={{ colorScheme: "dark" }} min={from || undefined} />
                  </div>
                  <div className="flex items-end">
                    <div className="flex w-full flex-wrap items-center gap-1.5">
                      {[
                        { label: "7d", days: 7 },
                        { label: "30d", days: 30 },
                        { label: "90d", days: 90 },
                      ].map((q) => (
                        <button
                          key={q.label}
                          type="button"
                          onClick={() => {
                            const now = new Date();
                            const start = new Date(now.getTime() - (q.days - 1) * 86400000);
                            setFrom(toDayInput(start));
                            setTo(toDayInput(now));
                            setPage(1);
                          }}
                          className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11.5px] font-medium text-slate-300 transition hover:border-violet-300/35 hover:text-white"
                        >
                          Last {q.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => { setFrom(""); setTo(""); setPage(1); }}
                        className="rounded-lg px-2 py-1.5 text-[11.5px] text-slate-500 transition hover:text-rose-300"
                      >
                        Clear dates
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3 sm:col-span-2 xl:col-span-5">
                    <p className="flex items-center gap-1.5 text-[11.5px] text-slate-500">
                      <CalendarDays className="h-3.5 w-3.5" /> Date filters apply to when a response was submitted (or started, for drafts).
                    </p>
                    <button onClick={clearFilters} disabled={!hasFilters} className="text-[11.5px] font-medium text-violet-300 hover:text-violet-200 disabled:opacity-40">
                      Reset all filters
                    </button>
                  </div>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* Body */}
        {loading ? (
          <TableSkeleton rows={6} cols={7} />
        ) : listError ? (
          <EmptyState
            icon={X}
            title="Could not load responses"
            description={listError}
            action={
              <button onClick={() => void load()} className="btn btn-primary btn-sm">
                <RefreshCw className="h-3.5 w-3.5" /> Try again
              </button>
            }
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={MessageSquareText}
            title={hasFilters ? "No responses match these filters" : "No responses yet"}
            description={
              hasFilters
                ? "Try widening the date range, switching the status or clearing some filters."
                : "Once students start answering published feedback forms, their submissions will show up here in real time."
            }
            action={
              hasFilters ? (
                <button onClick={clearFilters} className="btn btn-ghost btn-sm">Clear filters</button>
              ) : (
                <Link href="/admin/feedback" className="btn btn-primary btn-sm">
                  <FileText className="h-4 w-4" /> Go to feedback forms
                </Link>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base min-w-[1000px]">
              <thead>
                <tr>
                  <th>Respondent</th>
                  <th>Form</th>
                  <th>Status</th>
                  <th className="text-center">Avg rating</th>
                  <th className="text-center">Answers</th>
                  <th>Time spent</th>
                  <th>Submitted / started</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {rows.map((r) => {
                    return (
                      <motion.tr key={r.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }}>
                        <td>
                          <div className="flex items-center gap-3">
                            {r.anonymous ? (
                              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-emerald-400/20 bg-emerald-500/10 text-emerald-200">
                                <Lock className="h-4 w-4" />
                              </span>
                            ) : (
                              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500/35 via-indigo-500/25 to-cyan-400/25 text-[11px] font-bold text-white">
                                {r.studentName.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("")}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-medium text-slate-100">{r.studentName}</p>
                              <p className="mt-0.5 truncate text-[11.5px] text-slate-500">
                                {r.anonymous ? (
                                  <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" /> Identity hidden by anonymous form</span>
                                ) : (
                                  <>
                                    <span className="font-mono">{r.rollNumber}</span>
                                    {r.courseCode ? ` · ${r.courseCode}` : ""}
                                    {r.batchName ? ` · ${r.batchName}` : ""}
                                  </>
                                )}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td>
                          <button onClick={() => setDetailId(r.id)} className="max-w-[230px] truncate text-left text-[12.5px] font-medium text-slate-200 transition hover:text-violet-200" title={r.formTitle}>
                            {r.formTitle}
                          </button>
                        </td>
                        <td>
                          {r.status === "SUBMITTED" ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" /> Submitted
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                              <RotateCcw className="h-3 w-3" /> In progress
                            </span>
                          )}
                        </td>
                        <td className="text-center">
                          {r.averageRating !== null ? (
                            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-amber-200">
                              <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" /> {formatRating(r.averageRating, 2)}
                            </span>
                          ) : (
                            <span className="text-[12px] text-slate-600">—</span>
                          )}
                        </td>
                        <td className="text-center">
                          <span className="inline-grid h-7 min-w-7 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 text-[12px] font-semibold text-slate-200 tabular">{r.answersCount}</span>
                        </td>
                        <td>
                          <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-300 tabular">
                            <Timer className="h-3.5 w-3.5 text-cyan-300" /> {duration(r.timeSpentSecs)}
                          </span>
                        </td>
                        <td>
                          <div className="text-[12px] text-slate-300">
                            {r.submittedAt ? (
                              <>
                                <span className="block">{formatDateTime(r.submittedAt)}</span>
                                <span className="mt-0.5 block text-[11px] text-slate-500">{timeAgo(r.submittedAt)}</span>
                              </>
                            ) : (
                              <>
                                <span className="block">Started {formatDateTime(r.startedAt)}</span>
                                <span className="mt-0.5 block text-[11px] text-slate-500">Saved {timeAgo(r.lastSavedAt)}</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => setDetailId(r.id)}
                              className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-slate-400 transition hover:border-violet-300/35 hover:bg-violet-500/10 hover:text-violet-200"
                              title="View response"
                              aria-label="View response"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => requestDelete(r.id, `${r.formTitle}${r.anonymous ? "" : ` · ${r.studentName}`}`)}
                              className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-slate-400 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-200"
                              title="Delete response"
                              aria-label="Delete response"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}

        {/* Footer */}
        {!loading && !listError && rows.length > 0 ? (
          <div className="flex flex-col gap-3 border-t border-white/[0.06] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-500">
              <span>Rows per page</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="input-base !w-auto !py-1 !px-2 text-[12px]"
                aria-label="Rows per page"
              >
                {[10, 25, 50].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              {hasFilters ? (
                <button onClick={clearFilters} className="ml-1 text-violet-300 hover:text-violet-200">Clear filters</button>
              ) : null}
            </div>
            <Pagination page={page} pageCount={pageCount} total={total} onChange={setPage} />
          </div>
        ) : null}
      </div>

      <p className="mt-5 flex items-start justify-center gap-2 px-4 text-center text-[11.5px] leading-relaxed text-slate-600">
        <Download className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Export buttons respect every active filter. Exports are logged in the activity trail so you always know who downloaded feedback data.
      </p>

      <DetailModal id={detailId} onClose={() => setDetailId(null)} onDelete={onDetailDelete} />

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete this response?"
        description={
          deleteTarget
            ? `${deleteTarget.label} will be permanently deleted along with every answer stored in it. Aggregate analytics and reports will update immediately. This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete response"
      />
    </div>
  );
}
