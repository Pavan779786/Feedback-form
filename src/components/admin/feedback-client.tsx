"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  CalendarClock,
  Check,
  Clock,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Layers,
  ListChecks,
  ListTree,
  Lock,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/shell";
import { Modal, ConfirmDialog } from "@/components/ui/overlays";
import { EmptyState, Pill, StatusBadge } from "@/components/ui/misc";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/client";
import { cn, daysUntil, formatDate, formatDateTime, formatPercent, formatRating, toDateInput } from "@/lib/utils";
import { formPhase, getTheme, THEMES, THEME_KEYS, type ThemeKey } from "@/lib/constants";
import type { FormListItem } from "@/lib/types";

type CourseOpt = { id: string; name: string; code: string };
type BatchOpt = { id: string; name: string; courseId: string; courseName?: string };

const STATUS_TABS = [
  { key: "ALL", label: "All forms" },
  { key: "PUBLISHED", label: "Published" },
  { key: "DRAFT", label: "Drafts" },
  { key: "CLOSED", label: "Closed" },
  { key: "ARCHIVED", label: "Archived" },
] as const;

const PHASE_META: Record<string, { label: string; tone: "emerald" | "cyan" | "amber" | "default" }> = {
  live: { label: "Live - accepting responses", tone: "emerald" },
  scheduled: { label: "Scheduled", tone: "cyan" },
  expired: { label: "Deadline passed", tone: "amber" },
  closed: { label: "Closed", tone: "amber" },
  draft: { label: "Draft", tone: "default" },
  archived: { label: "Archived", tone: "default" },
};

function targetLabel(form: FormListItem, batches: BatchOpt[], courses: CourseOpt[]) {
  if (form.targetType === "ALL") return "All active students";
  if (form.targetType === "BATCH") {
    const names = form.batchIds.map((id) => batches.find((b) => b.id === id)?.name).filter(Boolean) as string[];
    return names.length ? (names.length <= 2 ? names.join(", ") : `${names.length} batches`) : "No batches";
  }
  const names = form.courseIds.map((id) => courses.find((c) => c.id === id)?.code).filter(Boolean) as string[];
  return names.length ? names.join(", ") : "No courses";
}

/* ------------------------------ Toggle switch ----------------------------- */

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200",
        checked ? "border-violet-300/40 bg-gradient-to-r from-violet-500 to-indigo-500" : "border-white/10 bg-white/[0.06]",
      )}
    >
      <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} className={cn("h-4.5 w-4.5 rounded-full bg-white shadow-md", checked ? "ml-[22px]" : "ml-[3px]")} style={{ height: 18, width: 18 }} />
    </button>
  );
}

/* ============================== New form modal ============================= */

function NewFormModal({
  open,
  onClose,
  courses,
  batches,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  courses: CourseOpt[];
  batches: BatchOpt[];
  onCreated: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [theme, setTheme] = useState<ThemeKey>("violet");
  const [targetType, setTargetType] = useState<"ALL" | "BATCH" | "COURSE">("ALL");
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [courseIds, setCourseIds] = useState<string[]>([]);
  const [estimatedMinutes, setEstimatedMinutes] = useState(5);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [startAt, setStartAt] = useState("");
  const [deadline, setDeadline] = useState("");
  const [welcomeTitle, setWelcomeTitle] = useState("");
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [thankYouTitle, setThankYouTitle] = useState("");
  const [thankYouMessage, setThankYouMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setTitle("");
    setDescription("");
    setTheme("violet");
    setTargetType("ALL");
    setBatchIds([]);
    setCourseIds([]);
    setEstimatedMinutes(5);
    setIsAnonymous(false);
    setStartAt("");
    setDeadline("");
    setWelcomeTitle("");
    setWelcomeMessage("");
    setThankYouTitle("");
    setThankYouMessage("");
    setError(null);
  };

  const toggleBatch = (id: string) => setBatchIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleCourse = (id: string) => setCourseIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const quickDeadline = (days: number) => {
    const d = new Date(Date.now() + days * 86400000);
    d.setSeconds(0, 0);
    setDeadline(toDateInput(d));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 3) return setError("Give your form a title with at least 3 characters.");
    if (targetType === "BATCH" && batchIds.length === 0) return setError("Select at least one batch to publish to.");
    if (targetType === "COURSE" && courseIds.length === 0) return setError("Select at least one course to publish to.");
    if (startAt && deadline && new Date(deadline) <= new Date(startAt)) return setError("The deadline must be after the start date.");

    setSaving(true);
    try {
      const res = await api<{ form: { id: string } }>("/api/admin/forms", {
        method: "POST",
        body: {
          title: title.trim(),
          description: description.trim() || null,
          theme,
          targetType,
          batchIds: targetType === "BATCH" ? batchIds : [],
          courseIds: targetType === "COURSE" ? courseIds : [],
          estimatedMinutes: Number(estimatedMinutes) || 5,
          isAnonymous,
          startAt: startAt ? new Date(startAt).toISOString() : null,
          deadline: deadline ? new Date(deadline).toISOString() : null,
          welcomeTitle: welcomeTitle.trim() || null,
          welcomeMessage: welcomeMessage.trim() || null,
          thankYouTitle: thankYouTitle.trim() || null,
          thankYouMessage: thankYouMessage.trim() || null,
        },
      });
      toast.success("Draft form created", "Add questions in the builder, then publish when ready.");
      reset();
      onCreated();
      onClose();
      router.push(`/admin/builder/${res.form.id}`);
    } catch (err) {
      const msg = (err as Error).message || "Could not create the form.";
      setError(msg);
      toast.error("Could not create form", msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!saving) onClose();
      }}
      title="Create a feedback form"
      description="Set up the basics now — you'll design questions in the visual builder next."
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="new-form" className="btn btn-primary" disabled={saving}>
            {saving ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Creating…
              </>
            ) : (
              <>
                Create &amp; open builder <ListTree className="h-4 w-4" />
              </>
            )}
          </button>
        </>
      }
    >
      <form id="new-form" onSubmit={submit} className="space-y-5" noValidate>
        <div>
          <label className="label" htmlFor="nf-title">Form title</label>
          <input
            id="nf-title"
            className="input-base"
            placeholder="e.g. End-Semester Course Experience Survey"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            autoFocus
          />
          <p className="mt-1 text-[11px] text-slate-500">{title.length}/160 characters</p>
        </div>

        <div>
          <label className="label" htmlFor="nf-desc">Description <span className="text-slate-600">(optional)</span></label>
          <textarea
            id="nf-desc"
            className="input-base"
            rows={2}
            placeholder="Shown to students on their dashboard and on the welcome screen."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={3000}
          />
        </div>

        <div>
          <span className="label">Theme</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {THEME_KEYS.map((key) => {
              const t = THEMES[key];
              const active = theme === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTheme(key)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition",
                    active ? "border-violet-300/50 bg-white/[0.07] text-white shadow-lg shadow-violet-500/10" : "border-white/[0.08] bg-white/[0.025] text-slate-400 hover:border-white/20 hover:text-white",
                  )}
                >
                  <span className="h-6 w-6 shrink-0 rounded-lg shadow-inner" style={{ background: t.swatch }} />
                  <span className="min-w-0 flex-1 truncate">{t.name}</span>
                  {active ? <Check className="h-3.5 w-3.5 shrink-0 text-violet-300" /> : null}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="label">Audience</span>
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: "ALL" as const, label: "All students", icon: Users },
              { key: "BATCH" as const, label: "Specific batches", icon: Layers },
              { key: "COURSE" as const, label: "Specific courses", icon: FileText },
            ].map((o) => (
              <button
                key={o.key}
                type="button"
                onClick={() => setTargetType(o.key)}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-medium transition sm:flex-row sm:justify-center",
                  targetType === o.key ? "border-violet-300/50 bg-violet-500/15 text-white" : "border-white/[0.08] bg-white/[0.025] text-slate-400 hover:border-white/20",
                )}
              >
                <o.icon className="h-4 w-4" /> {o.label}
              </button>
            ))}
          </div>
          <AnimatePresence initial={false}>
            {targetType === "BATCH" ? (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <div className="mt-3 max-h-44 space-y-2 overflow-y-auto rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5">
                  {batches.length === 0 ? <p className="p-2 text-xs text-slate-500">No batches exist yet.</p> : null}
                  {batches.map((b) => (
                    <label key={b.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-slate-300 hover:bg-white/[0.04]">
                      <input type="checkbox" checked={batchIds.includes(b.id)} onChange={() => toggleBatch(b.id)} className="h-4 w-4 accent-violet-500" />
                      <span className="flex-1">{b.name}</span>
                      {b.courseName ? <span className="text-[11px] text-slate-500">{b.courseName}</span> : null}
                    </label>
                  ))}
                </div>
                {batchIds.length ? <p className="mt-1.5 text-[11px] text-violet-200/80">{batchIds.length} batch{batchIds.length === 1 ? "" : "es"} selected</p> : null}
              </motion.div>
            ) : null}
            {targetType === "COURSE" ? (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <div className="mt-3 max-h-44 space-y-2 overflow-y-auto rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5">
                  {courses.map((c) => (
                    <label key={c.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-slate-300 hover:bg-white/[0.04]">
                      <input type="checkbox" checked={courseIds.includes(c.id)} onChange={() => toggleCourse(c.id)} className="h-4 w-4 accent-violet-500" />
                      <span className="rounded-md bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-bold text-violet-200">{c.code}</span>
                      <span className="flex-1">{c.name}</span>
                    </label>
                  ))}
                </div>
                {courseIds.length ? <p className="mt-1.5 text-[11px] text-violet-200/80">{courseIds.length} course{courseIds.length === 1 ? "" : "s"} selected</p> : null}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <div className="grid gap-4 sm:grid-cols-[140px_1fr_1fr]">
          <div>
            <label className="label" htmlFor="nf-min">Estimated minutes</label>
            <input id="nf-min" type="number" min={1} max={120} className="input-base" value={estimatedMinutes} onChange={(e) => setEstimatedMinutes(Number(e.target.value))} />
          </div>
          <div>
            <label className="label" htmlFor="nf-start">Opens at <span className="text-slate-600">(optional)</span></label>
            <input id="nf-start" type="datetime-local" className="input-base" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="nf-deadline">Deadline <span className="text-slate-600">(optional)</span></label>
            <input id="nf-deadline" type="datetime-local" className="input-base" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </div>
        </div>
        <div className="-mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-slate-500">Quick deadline:</span>
          {[3, 7, 14].map((d) => (
            <button key={d} type="button" onClick={() => quickDeadline(d)} className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-slate-300 transition hover:border-violet-300/40 hover:text-white">
              +{d} days
            </button>
          ))}
          {deadline ? (
            <button type="button" onClick={() => setDeadline("")} className="rounded-lg px-2 py-1 text-slate-500 hover:text-rose-300">
              Clear
            </button>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] px-4 py-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-500/15 text-violet-200">
              <Lock className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[13px] font-medium text-white">Anonymous responses</p>
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500">Hide student identities in responses, exports and analytics for this form.</p>
            </div>
          </div>
          <Switch checked={isAnonymous} onChange={setIsAnonymous} label="Anonymous responses" />
        </div>

        <details className="group rounded-2xl border border-white/[0.08] bg-white/[0.02] px-4 py-3">
          <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] font-medium text-slate-300">
            Welcome &amp; thank-you screens <span className="text-[11px] text-slate-500 group-open:hidden">Optional</span>
          </summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="nf-wt">Welcome title</label>
              <input id="nf-wt" className="input-base" placeholder="Your feedback matters" value={welcomeTitle} onChange={(e) => setWelcomeTitle(e.target.value)} maxLength={160} />
            </div>
            <div>
              <label className="label" htmlFor="nf-tt">Thank-you title</label>
              <input id="nf-tt" className="input-base" placeholder="Thank you for your feedback!" value={thankYouTitle} onChange={(e) => setThankYouTitle(e.target.value)} maxLength={160} />
            </div>
            <div>
              <label className="label" htmlFor="nf-wm">Welcome message</label>
              <textarea id="nf-wm" className="input-base" rows={2} placeholder="A short note shown before the first question" value={welcomeMessage} onChange={(e) => setWelcomeMessage(e.target.value)} maxLength={1500} />
            </div>
            <div>
              <label className="label" htmlFor="nf-tm">Thank-you message</label>
              <textarea id="nf-tm" className="input-base" rows={2} placeholder="Shown after the student submits" value={thankYouMessage} onChange={(e) => setThankYouMessage(e.target.value)} maxLength={1500} />
            </div>
          </div>
        </details>

        {error ? (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            <X className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

/* ================================ Main client ============================== */

export function FeedbackClient({
  initialForms,
  courses,
  batches,
}: {
  initialForms: FormListItem[];
  courses: CourseOpt[];
  batches: BatchOpt[];
}) {
  const toast = useToast();
  const [forms, setForms] = useState<FormListItem[]>(initialForms);
  const [tab, setTab] = useState<(typeof STATUS_TABS)[number]["key"]>("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FormListItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{ forms: FormListItem[] }>("/api/admin/forms");
      setForms(res.forms);
    } catch (e) {
      toast.error("Could not refresh forms", (e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: forms.length };
    for (const f of forms) c[f.status] = (c[f.status] ?? 0) + 1;
    return c;
  }, [forms]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return forms.filter(
      (f) =>
        (tab === "ALL" || f.status === tab) &&
        (!q || f.title.toLowerCase().includes(q) || (f.description ?? "").toLowerCase().includes(q)),
    );
  }, [forms, tab, search]);

  const changeStatus = async (form: FormListItem, status: "DRAFT" | "PUBLISHED" | "CLOSED" | "ARCHIVED") => {
    setBusyId(form.id);
    setMenuId(null);
    try {
      const res = await api<{ form: unknown; notified: number }>(`/api/admin/forms/${form.id}/status`, { method: "POST", body: { status } });
      const label =
        status === "PUBLISHED" ? "Form published" : status === "DRAFT" ? "Moved to draft" : status === "CLOSED" ? "Form closed" : "Form archived";
      toast.success(
        label,
        status === "PUBLISHED" && res.notified > 0
          ? `${res.notified} eligible student${res.notified === 1 ? "" : "s"} notified in their portal.`
          : form.title,
      );
      await load();
    } catch (e) {
      toast.error("Could not update form status", (e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const duplicate = async (form: FormListItem) => {
    setBusyId(form.id);
    setMenuId(null);
    try {
      await api(`/api/admin/forms/${form.id}/duplicate`, { method: "POST" });
      toast.success("Form duplicated", "A fresh draft copy with all questions and logic was created.");
      await load();
    } catch (e) {
      toast.error("Could not duplicate form", (e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/api/admin/forms/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Form deleted", `${deleteTarget.title} and its responses were removed.`);
      setDeleteTarget(null);
      await load();
    } catch (e) {
      toast.error("Could not delete form", (e as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <AdminPageHeader
        eyebrow="Workspace"
        title="Feedback Management"
        description="Create, publish and monitor every feedback form. Publish a form to notify its audience instantly and open it in the student portal."
        actions={
          <>
            <button onClick={() => void load()} className="btn btn-ghost btn-sm" disabled={loading}>
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} /> Refresh
            </button>
            <button onClick={() => setCreateOpen(true)} className="btn btn-primary">
              <Plus className="h-4 w-4" /> New feedback form
            </button>
          </>
        }
      />

      {/* toolbar */}
      <div className="glass mb-5 flex flex-col gap-3 rounded-2xl p-3.5 md:flex-row md:items-center md:justify-between">
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.07] bg-white/[0.025] p-1">
          {STATUS_TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                tab === t.key ? "bg-gradient-to-r from-violet-500 to-indigo-500 text-white shadow-lg shadow-violet-500/25" : "text-slate-400 hover:text-white",
              )}
            >
              {t.label}
              <span className={cn("rounded-md px-1.5 py-0.5 text-[10px] tabular", tab === t.key ? "bg-white/20 text-white" : "bg-white/[0.06] text-slate-500")}>
                {counts[t.key] ?? 0}
              </span>
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search forms…" className="input-base !py-2 pl-9 text-[13px]" aria-label="Search forms" />
          {search ? (
            <button onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white" aria-label="Clear search">
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass rounded-3xl">
          <EmptyState
            icon={FileText}
            title={forms.length === 0 ? "No feedback forms yet" : "No forms match your filters"}
            description={
              forms.length === 0
                ? "Create your first feedback form, add questions in the builder and publish it to students."
                : "Try a different status tab or clear your search."
            }
            action={
              forms.length === 0 ? (
                <button onClick={() => setCreateOpen(true)} className="btn btn-primary">
                  <Plus className="h-4 w-4" /> Create your first form
                </button>
              ) : (
                <button
                  onClick={() => {
                    setTab("ALL");
                    setSearch("");
                  }}
                  className="btn btn-ghost"
                >
                  Clear filters
                </button>
              )
            }
          />
        </div>
      ) : (
        <motion.div layout className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {filtered.map((form) => {
              const theme = getTheme(form.theme);
              const phase = formPhase(form);
              const phaseMeta = PHASE_META[phase] ?? PHASE_META.draft;
              const days = daysUntil(form.deadline);
              const busy = busyId === form.id;
              const contentCount = form.questions.filter((q) => q.type !== "SECTION").length;
              const menuOpen = menuId === form.id;
              return (
                <motion.article
                  key={form.id}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="glass gradient-ring group relative flex flex-col rounded-3xl transition-transform duration-300 hover:-translate-y-0.5"
                >
                  <div className="h-1.5 rounded-t-[23px]" style={{ background: theme.gradient }} />
                  <div className="flex flex-1 flex-col p-5">
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={form.status} />
                        <Pill tone={phaseMeta.tone}>
                          {phase === "scheduled" && form.startAt ? `Scheduled · ${formatDate(form.startAt)}` : phaseMeta.label}
                        </Pill>
                      </div>
                      <div className="relative shrink-0">
                        <button
                          onClick={() => setMenuId(menuOpen ? null : form.id)}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-slate-400 transition hover:border-white/20 hover:text-white"
                          aria-label="Form actions"
                          aria-expanded={menuOpen}
                        >
                          {busy ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-violet-300/40 border-t-violet-300" /> : <MoreHorizontal className="h-4 w-4" />}
                        </button>
                        <AnimatePresence>
                          {menuOpen ? (
                            <>
                              <div className="fixed inset-0 z-30" onClick={() => setMenuId(null)} />
                              <motion.div
                                initial={{ opacity: 0, y: 6, scale: 0.96 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                                transition={{ duration: 0.14 }}
                                className="glass-strong absolute right-0 z-40 mt-1.5 w-52 rounded-xl p-1.5"
                              >
                                <button onClick={() => void duplicate(form)} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] text-slate-300 hover:bg-white/[0.06] hover:text-white">
                                  <Copy className="h-3.5 w-3.5" /> Duplicate as draft
                                </button>
                                {form.status === "PUBLISHED" ? (
                                  <>
                                    <button onClick={() => void changeStatus(form, "DRAFT")} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] text-slate-300 hover:bg-white/[0.06] hover:text-white">
                                      <EyeOff className="h-3.5 w-3.5" /> Unpublish to draft
                                    </button>
                                    <button onClick={() => void changeStatus(form, "CLOSED")} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] text-slate-300 hover:bg-white/[0.06] hover:text-white">
                                      <CalendarClock className="h-3.5 w-3.5" /> Close form now
                                    </button>
                                  </>
                                ) : null}
                                {form.status === "CLOSED" || form.status === "ARCHIVED" ? (
                                  <button onClick={() => void changeStatus(form, "DRAFT")} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] text-slate-300 hover:bg-white/[0.06] hover:text-white">
                                    <FileText className="h-3.5 w-3.5" /> Restore as draft
                                  </button>
                                ) : null}
                                {form.status !== "ARCHIVED" ? (
                                  <button onClick={() => void changeStatus(form, "ARCHIVED")} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] text-slate-300 hover:bg-white/[0.06] hover:text-white">
                                    <Archive className="h-3.5 w-3.5" /> Archive form
                                  </button>
                                ) : null}
                                <div className="my-1 h-px bg-white/[0.07]" />
                                <button
                                  onClick={() => {
                                    setMenuId(null);
                                    setDeleteTarget(form);
                                  }}
                                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] text-rose-300 hover:bg-rose-500/10"
                                >
                                  <Trash2 className="h-3.5 w-3.5" /> Delete permanently
                                </button>
                              </motion.div>
                            </>
                          ) : null}
                        </AnimatePresence>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white shadow-lg" style={{ background: theme.gradient, boxShadow: `0 10px 26px -10px ${theme.glow}` }}>
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <Link href={`/admin/builder/${form.id}`} className="font-display text-[16px] font-semibold leading-snug text-white transition group-hover:text-violet-100">
                          {form.title}
                        </Link>
                        <p className="mt-1 line-clamp-2 min-h-[34px] text-[12.5px] leading-relaxed text-slate-400">
                          {form.description || "No description added yet."}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3.5 flex flex-wrap gap-1.5">
                      <span className="chip"><Users className="h-3 w-3 text-violet-300" /> {targetLabel(form, batches, courses)}</span>
                      <span className="chip"><ListChecks className="h-3 w-3 text-sky-300" /> {contentCount} question{contentCount === 1 ? "" : "s"}</span>
                      {form.isAnonymous ? <span className="chip"><Lock className="h-3 w-3 text-emerald-300" /> Anonymous</span> : null}
                      <span className="chip"><Clock className="h-3 w-3 text-amber-300" /> ~{form.estimatedMinutes} min</span>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
                      <div>
                        <p className="tabular font-display text-lg font-bold leading-none text-white">{form.stats.expected}</p>
                        <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-slate-500">Expected</p>
                      </div>
                      <div>
                        <p className="tabular font-display text-lg font-bold leading-none text-white">{form.stats.submitted}</p>
                        <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-slate-500">Submitted</p>
                      </div>
                      <div>
                        <p className="tabular font-display text-lg font-bold leading-none text-white">{formatRating(form.stats.avgRating)}</p>
                        <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-slate-500">Avg rating</p>
                      </div>
                    </div>

                    <div className="mt-3.5">
                      <div className="mb-1.5 flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">Participation</span>
                        <span className="font-semibold text-slate-200">
                          {formatPercent(form.stats.participation)} {form.stats.drafts > 0 ? <span className="ml-1 font-normal text-slate-500">· {form.stats.drafts} in progress</span> : null}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, form.stats.participation * 100)}%` }}
                          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                          className="h-full rounded-full"
                          style={{ background: theme.gradient }}
                        />
                      </div>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between gap-2 text-[11.5px] text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarClock className="h-3.5 w-3.5" />
                        {form.deadline ? `Due ${formatDateTime(form.deadline)}` : "No deadline set"}
                      </span>
                      {form.deadline && phase === "live" && days !== null ? (
                        <span className={cn("font-semibold", days <= 2 ? "text-amber-300" : "text-slate-400")}>{days <= 0 ? "Today" : `${days}d left`}</span>
                      ) : null}
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-4">
                      <Link href={`/admin/builder/${form.id}`} className="btn btn-primary btn-sm flex-1">
                        <ListTree className="h-3.5 w-3.5" /> Open builder
                      </Link>
                      {form.status === "PUBLISHED" ? (
                        <button onClick={() => void changeStatus(form, "DRAFT")} disabled={busy} className="btn btn-ghost btn-sm" title="Unpublish">
                          <EyeOff className="h-3.5 w-3.5" /> Unpublish
                        </button>
                      ) : (
                        <button onClick={() => void changeStatus(form, "PUBLISHED")} disabled={busy} className="btn btn-ghost btn-sm !border-emerald-400/25 !bg-emerald-500/10 text-emerald-200 hover:!bg-emerald-500/20" title="Publish form">
                          <Send className="h-3.5 w-3.5" /> Publish
                        </button>
                      )}
                      <Link href={`/preview/${form.id}`} target="_blank" className="btn btn-ghost btn-sm btn-icon" title="Preview form" aria-label="Preview form">
                        <Eye className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}

      <NewFormModal open={createOpen} onClose={() => setCreateOpen(false)} courses={courses} batches={batches} onCreated={() => void load()} />

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete this feedback form?"
        description={
          deleteTarget
            ? `“${deleteTarget.title}” will be permanently removed along with ${deleteTarget.stats.submitted} submitted response${deleteTarget.stats.submitted === 1 ? "" : "s"}. This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete form"
      />
    </div>
  );
}
