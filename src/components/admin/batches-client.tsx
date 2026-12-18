"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarDays,
  GraduationCap,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/shell";
import { Modal, ConfirmDialog } from "@/components/ui/overlays";
import { EmptyState, TableSkeleton } from "@/components/ui/misc";
import { AnimatedCounter } from "@/components/ui/effects";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";

export type BatchRow = {
  id: string;
  name: string;
  code: string | null;
  year: number | null;
  courseId: string;
  academicYearId: string | null;
  course: { id: string; name: string; code: string };
  academicYear: { id: string; name: string } | null;
  _count: { students: number };
};

type CourseOpt = { id: string; name: string; code: string; academicYearId?: string | null };
type YearOpt = { id: string; name: string };

type BatchForm = { name: string; code: string; year: string; courseId: string; academicYearId: string };

const EMPTY: BatchForm = { name: "", code: "", year: String(new Date().getFullYear()), courseId: "", academicYearId: "" };

function BatchModal({
  open,
  editing,
  courses,
  years,
  onClose,
  onSaved,
}: {
  open: boolean;
  editing: BatchRow | null;
  courses: CourseOpt[];
  years: YearOpt[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState<BatchForm>(EMPTY);
  const [targetKey, setTargetKey] = useState("__closed__");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const key = open ? editing?.id ?? "__new__" : "__closed__";
  if (key !== targetKey) {
    setTargetKey(key);
    if (open) {
      if (editing) {
        setForm({
          name: editing.name,
          code: editing.code ?? "",
          year: editing.year ? String(editing.year) : "",
          courseId: editing.courseId,
          academicYearId: editing.academicYearId ?? "",
        });
      } else {
        const firstCourse = courses[0];
        setForm({
          ...EMPTY,
          courseId: firstCourse?.id ?? "",
          academicYearId: years.find((y) => (y as { isActive?: boolean }).isActive)?.id ?? firstCourse?.academicYearId ?? years[0]?.id ?? "",
        });
      }
      setError(null);
    }
  }

  const set = (p: Partial<BatchForm>) => setForm((f) => ({ ...f, ...p }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.name.trim().length < 2) return setError("Batch name is required (e.g. CSE 2026 · Section A).");
    if (!form.courseId) return setError("Select the course this batch belongs to.");
    let year: number | null = null;
    if (form.year.trim()) {
      year = Number(form.year);
      if (!Number.isInteger(year) || year < 2000 || year > 2100) return setError("Year must be a whole number between 2000 and 2100.");
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        code: form.code.trim() || null,
        year,
        courseId: form.courseId,
        academicYearId: form.academicYearId || null,
      };
      if (editing) {
        await api(`/api/admin/batches/${editing.id}`, { method: "PATCH", body: payload });
        toast.success("Batch updated", `${payload.name} has been saved.`);
      } else {
        await api("/api/admin/batches", { method: "POST", body: payload });
        toast.success("Batch created", `${payload.name} is ready for students and feedback targeting.`);
      }
      onSaved();
      onClose();
    } catch (err) {
      const msg = (err as Error).message || "Could not save the batch.";
      setError(msg);
      toast.error("Could not save batch", msg);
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
      title={editing ? "Edit batch" : "Add a batch"}
      description={editing ? "Rename the batch, move it to another course or change its academic year." : "Batches are sections within a course. Students and feedback audiences can be targeted by batch."}
      size="lg"
      accent="#22d3ee"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" form="batch-form" className="btn btn-primary" disabled={saving}>
            {saving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : editing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {saving ? "Saving..." : editing ? "Save changes" : "Create batch"}
          </button>
        </>
      }
    >
      <form id="batch-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_170px]">
          <div>
            <label htmlFor="bf-name" className="label">Batch name</label>
            <input id="bf-name" value={form.name} onChange={(e) => set({ name: e.target.value })} className="input-base" placeholder="e.g. CSE 2026 · Section A" maxLength={120} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="bf-code" className="label">Batch code <span className="text-slate-600">(optional)</span></label>
            <input id="bf-code" value={form.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} className="input-base font-mono uppercase" placeholder="CS-A-26" maxLength={30} autoComplete="off" />
            <p className="mt-1 text-[11px] text-slate-500">Used in CSV imports.</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="bf-course" className="label">Course</label>
            <select id="bf-course" value={form.courseId} onChange={(e) => set({ courseId: e.target.value })} className="input-base cursor-pointer">
              <option value="">Select a course...</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code} · {c.name}</option>
              ))}
            </select>
            {courses.length === 0 ? (
              <p className="mt-1.5 text-[11.5px] text-amber-300/80">
                No courses exist yet. <Link href="/admin/courses" className="underline hover:text-amber-200">Create a course first</Link>.
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="bf-year" className="label">Cohort year <span className="text-slate-600">(optional)</span></label>
            <input id="bf-year" type="number" min={2000} max={2100} value={form.year} onChange={(e) => set({ year: e.target.value })} className="input-base" placeholder="2026" />
          </div>
        </div>

        <div>
          <label htmlFor="bf-ay" className="label">Academic year</label>
          <select id="bf-ay" value={form.academicYearId} onChange={(e) => set({ academicYearId: e.target.value })} className="input-base cursor-pointer">
            <option value="">Not assigned</option>
            {years.map((y) => (
              <option key={y.id} value={y.id}>{y.name}</option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-slate-500">Defaults to the course&apos;s academic year when left unset on creation.</p>
        </div>

        {error ? (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
            <X className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

export function BatchesClient({
  initialBatches,
  courses,
  years,
  initialCourseId = "",
}: {
  initialBatches: BatchRow[];
  courses: CourseOpt[];
  years: (YearOpt & { isActive?: boolean })[];
  initialCourseId?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [batches, setBatches] = useState<BatchRow[]>(initialBatches);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState(initialCourseId);
  const [yearFilter, setYearFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BatchRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BatchRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const seqRef = useRef(0);

  const reload = useCallback(async (spin = true) => {
    const seq = ++seqRef.current;
    if (spin) setRefreshing(true);
    try {
      const res = await api<{ batches: BatchRow[] }>("/api/admin/batches");
      if (seq !== seqRef.current) return;
      setBatches(res.batches);
      router.refresh();
    } catch (e) {
      if (seq !== seqRef.current) return;
      toast.error("Could not refresh batches", (e as Error).message);
    } finally {
      if (seq === seqRef.current) setRefreshing(false);
    }
  }, [router, toast]);

  // When arriving from the Courses page with ?courseId=..., fetch the authoritative list if needed.
  useEffect(() => {
    if (initialCourseId && !loadedOnce) {
      setLoadedOnce(true);
      void reload(true);
    }
  }, [initialCourseId, loadedOnce, reload]);

  const yearsPresent = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of batches) if (b.academicYear) map.set(b.academicYear.id, b.academicYear.name);
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [batches]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return batches.filter((b) => {
      const matchesQ =
        !q ||
        b.name.toLowerCase().includes(q) ||
        (b.code ?? "").toLowerCase().includes(q) ||
        b.course.code.toLowerCase().includes(q) ||
        b.course.name.toLowerCase().includes(q);
      const matchesCourse = !courseFilter || b.courseId === courseFilter;
      const matchesYear = !yearFilter || (yearFilter === "__none__" ? !b.academicYearId : b.academicYearId === yearFilter);
      return matchesQ && matchesCourse && matchesYear;
    });
  }, [batches, query, courseFilter, yearFilter]);

  const totals = useMemo(() => {
    const students = batches.reduce((a, b) => a + b._count.students, 0);
    const courseIds = new Set(batches.map((b) => b.courseId));
    const empty = batches.filter((b) => b._count.students === 0).length;
    return { students, courses: courseIds.size, empty, avg: batches.length ? Math.round(students / batches.length) : 0 };
  }, [batches]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api<{ ok: boolean; note?: string }>(`/api/admin/batches/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Batch deleted", res.note || `${deleteTarget.name} was removed.`);
      setDeleteTarget(null);
      await reload(false);
    } catch (e) {
      toast.error("Could not delete batch", (e as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  const stats = [
    { label: "Total batches", value: batches.length, icon: Layers, tone: "border-cyan-300/20 bg-cyan-500/10 text-cyan-200", hint: `${totals.courses} course${totals.courses === 1 ? "" : "s"}` },
    { label: "Students in batches", value: totals.students, icon: Users, tone: "border-emerald-300/20 bg-emerald-500/10 text-emerald-200", hint: `Avg ${totals.avg} per batch` },
    { label: "Average batch size", value: totals.avg, icon: GraduationCap, tone: "border-violet-300/20 bg-violet-500/10 text-violet-200", hint: totals.avg >= 12 ? "Healthy cohorts" : "Growing cohorts" },
    { label: "Empty batches", value: totals.empty, icon: CalendarDays, tone: "border-amber-300/20 bg-amber-500/10 text-amber-200", hint: totals.empty ? "No students assigned yet" : "Every batch has students" },
  ];

  const filtersActive = !!(query || courseFilter || yearFilter);

  return (
    <div>
      <AdminPageHeader
        eyebrow="Academics"
        icon={Layers}
        title="Batches"
        description="Sections within each course. Assign students to batches, and target feedback forms to specific batches from the builder."
        actions={
          <>
            <button onClick={() => void reload(true)} disabled={refreshing} className="btn btn-ghost btn-sm">
              <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} /> Refresh
            </button>
            <button
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              className="btn btn-primary btn-sm"
            >
              <Plus className="h-4 w-4" /> Add batch
            </button>
          </>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="glass flex items-center gap-3.5 rounded-2xl p-4">
            <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl border", s.tone)}>
              <s.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-[26px] font-bold leading-none tracking-tight text-white tabular">
                <AnimatedCounter value={s.value} />
              </p>
              <p className="mt-1.5 truncate text-[12.5px] font-medium text-slate-300">{s.label}</p>
              <p className="truncate text-[11px] text-slate-500">{s.hint}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="glass overflow-hidden rounded-3xl">
        <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 xl:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search batches, codes or courses..." className="input-base !py-2 pl-9 text-[13px]" aria-label="Search batches" />
              {query ? (
                <button onClick={() => setQuery("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white" aria-label="Clear search">
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
            <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="input-base !w-auto !py-2 text-[12.5px]" aria-label="Filter by course">
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code} · {c.name}</option>
              ))}
            </select>
            <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className="input-base !w-auto !py-2 text-[12.5px]" aria-label="Filter by academic year">
              <option value="">All academic years</option>
              {yearsPresent.map((y) => (
                <option key={y.id} value={y.id}>{y.name}</option>
              ))}
              <option value="__none__">Not assigned</option>
            </select>
            {filtersActive ? (
              <button
                onClick={() => {
                  setQuery("");
                  setCourseFilter("");
                  setYearFilter("");
                }}
                className="btn btn-ghost btn-sm"
              >
                <X className="h-3.5 w-3.5" /> Clear
              </button>
            ) : null}
          </div>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11.5px] font-medium text-slate-300">
            {filtered.length} of {batches.length} batch{batches.length === 1 ? "" : "es"}
          </span>
        </div>

        {batches.length === 0 && refreshing ? (
          <TableSkeleton rows={6} cols={6} />
        ) : batches.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="No batches yet"
            description="Batches are sections inside a course. Create one so students can be assigned and feedback can be targeted."
            action={
              <button
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
                className="btn btn-primary"
                disabled={courses.length === 0}
              >
                <Plus className="h-4 w-4" /> Add your first batch
              </button>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No batches match these filters"
            description="Try a different search term, course or academic year."
            action={
              <button
                onClick={() => {
                  setQuery("");
                  setCourseFilter("");
                  setYearFilter("");
                }}
                className="btn btn-ghost btn-sm"
              >
                Clear filters
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base min-w-[860px]">
              <thead>
                <tr>
                  <th>Batch</th>
                  <th>Course</th>
                  <th>Cohort</th>
                  <th>Academic year</th>
                  <th className="text-center">Students</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {filtered.map((b) => (
                    <motion.tr key={b.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }}>
                      <td>
                        <div className="flex items-center gap-3">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-500/10 text-cyan-200">
                            <Layers className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-slate-100">{b.name}</p>
                            {b.code ? <p className="mt-0.5 font-mono text-[11px] text-slate-500">{b.code}</p> : null}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="mr-1.5 rounded bg-violet-500/15 px-1.5 py-0.5 text-[10.5px] font-bold text-violet-200">{b.course.code}</span>
                        <span className="text-[12.5px] text-slate-300">{b.course.name}</span>
                      </td>
                      <td className="text-[12.5px] text-slate-300 tabular">{b.year ?? <span className="text-slate-600">—</span>}</td>
                      <td>
                        {b.academicYear ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                            <CalendarDays className="h-3 w-3" /> {b.academicYear.name}
                          </span>
                        ) : (
                          <span className="text-[12px] text-slate-600">Not assigned</span>
                        )}
                      </td>
                      <td className="text-center">
                        <span className={cn("inline-grid h-7 min-w-8 place-items-center rounded-lg border px-2 text-[12px] font-semibold tabular", b._count.students > 0 ? "border-emerald-400/15 bg-emerald-500/[0.08] text-emerald-200" : "border-white/[0.07] bg-white/[0.03] text-slate-500")}>
                          {b._count.students}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/admin/students?courseId=${b.courseId}&batchId=${b.id}`}
                            className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-slate-400 transition hover:border-white/20 hover:text-white"
                            title="View students in this batch"
                            aria-label={`View students in ${b.name}`}
                          >
                            <Users className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            onClick={() => {
                              setEditing(b);
                              setModalOpen(true);
                            }}
                            className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-slate-400 transition hover:border-violet-300/35 hover:bg-violet-500/10 hover:text-violet-200"
                            title="Edit batch"
                            aria-label={`Edit ${b.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(b)}
                            className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-slate-400 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-200"
                            title="Delete batch"
                            aria-label={`Delete ${b.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </div>

      <BatchModal
        open={modalOpen}
        editing={editing}
        courses={courses}
        years={years}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          // The modal closes right after this callback, so reload without a spinner.
          void reload(false);
        }}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete this batch?"
        description={
          deleteTarget
            ? `${deleteTarget.name} will be permanently removed. ${deleteTarget._count.students} student${deleteTarget._count.students === 1 ? "" : "s"} currently in this batch will be unassigned from it, and forms targeting this batch will no longer include it. Their feedback history is kept.`
            : undefined
        }
        confirmLabel="Delete batch"
      />
    </div>
  );
}
