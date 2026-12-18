"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  GraduationCap,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/shell";
import { Modal, ConfirmDialog } from "@/components/ui/overlays";
import { EmptyState, Pill } from "@/components/ui/misc";
import { AnimatedCounter, Stagger, StaggerItem } from "@/components/ui/effects";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/client";
import { cn, formatDate } from "@/lib/utils";

export type CourseRow = {
  id: string;
  name: string;
  code: string;
  department: string | null;
  facultyName: string | null;
  description: string | null;
  academicYearId: string | null;
  academicYear: { id: string; name: string } | null;
  createdAt: string;
  _count: { batches: number; students: number };
};

export type YearOpt = { id: string; name: string; isActive?: boolean };

type CourseForm = {
  name: string;
  code: string;
  department: string;
  facultyName: string;
  description: string;
  academicYearId: string;
};

const EMPTY: CourseForm = { name: "", code: "", department: "", facultyName: "", description: "", academicYearId: "" };

const ACCENTS = [
  "from-violet-500 via-indigo-500 to-blue-500",
  "from-sky-500 via-cyan-500 to-teal-400",
  "from-fuchsia-500 via-purple-500 to-indigo-500",
  "from-emerald-500 via-teal-500 to-cyan-500",
  "from-amber-500 via-orange-500 to-rose-500",
  "from-rose-500 via-pink-500 to-fuchsia-500",
];

function CourseModal({
  open,
  editing,
  years,
  onClose,
  onSaved,
}: {
  open: boolean;
  editing: CourseRow | null;
  years: YearOpt[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState<CourseForm>(EMPTY);
  const [initId, setInitId] = useState<string | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync form whenever the modal opens or the edited row changes (adjust state during render).
  const targetKey = open ? editing?.id ?? "__new__" : "__closed__";
  if (targetKey !== initId) {
    setInitId(targetKey);
    if (open) {
      setForm(
        editing
          ? {
              name: editing.name,
              code: editing.code,
              department: editing.department ?? "",
              facultyName: editing.facultyName ?? "",
              description: editing.description ?? "",
              academicYearId: editing.academicYearId ?? "",
            }
          : { ...EMPTY, academicYearId: years.find((y) => y.isActive)?.id ?? years[0]?.id ?? "" },
      );
      setError(null);
    }
  }

  const set = (p: Partial<CourseForm>) => setForm((f) => ({ ...f, ...p }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.name.trim().length < 2) return setError("Course name is required.");
    if (form.code.trim().length < 2) return setError("Course code is required (e.g. CSE-301).");
    if (form.code.trim().length > 30) return setError("Course code must be 30 characters or fewer.");
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        department: form.department.trim() || null,
        facultyName: form.facultyName.trim() || null,
        description: form.description.trim() || null,
        academicYearId: form.academicYearId || null,
      };
      if (editing) {
        await api(`/api/admin/courses/${editing.id}`, { method: "PATCH", body: payload });
        toast.success("Course updated", `${payload.name} has been saved.`);
      } else {
        await api("/api/admin/courses", { method: "POST", body: payload });
        toast.success("Course created", `${payload.code} · ${payload.name} is now available for batches and students.`);
      }
      onSaved();
      onClose();
    } catch (err) {
      const msg = (err as Error).message || "Could not save the course.";
      setError(msg);
      toast.error("Could not save course", msg);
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
      title={editing ? "Edit course" : "Add a course"}
      description={editing ? "Update how this course appears across forms, students and reports." : "Programmes group batches and students, and appear as filters across analytics and reports."}
      size="lg"
      accent="#3b82f6"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" form="course-form" className="btn btn-primary" disabled={saving}>
            {saving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : editing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {saving ? "Saving..." : editing ? "Save changes" : "Create course"}
          </button>
        </>
      }
    >
      <form id="course-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
          <div>
            <label htmlFor="cf-name" className="label">Course name</label>
            <input id="cf-name" value={form.name} onChange={(e) => set({ name: e.target.value })} className="input-base" placeholder="e.g. B.Tech Computer Science" maxLength={160} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="cf-code" className="label">Course code</label>
            <input id="cf-code" value={form.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} className="input-base font-mono uppercase" placeholder="CSE-301" maxLength={30} autoComplete="off" />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cf-dept" className="label">Department <span className="text-slate-600">(optional)</span></label>
            <input id="cf-dept" value={form.department} onChange={(e) => set({ department: e.target.value })} className="input-base" placeholder="e.g. Computer Science & Engineering" maxLength={120} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="cf-faculty" className="label">Faculty lead <span className="text-slate-600">(optional)</span></label>
            <input id="cf-faculty" value={form.facultyName} onChange={(e) => set({ facultyName: e.target.value })} className="input-base" placeholder="e.g. Dr. Ananya Rao" maxLength={120} autoComplete="off" />
          </div>
        </div>

        <div>
          <label htmlFor="cf-desc" className="label">Description <span className="text-slate-600">(optional)</span></label>
          <textarea id="cf-desc" value={form.description} onChange={(e) => set({ description: e.target.value })} className="input-base" rows={3} placeholder="What does this programme cover?" maxLength={1500} />
        </div>

        <div>
          <label htmlFor="cf-year" className="label">Academic year</label>
          <select id="cf-year" value={form.academicYearId} onChange={(e) => set({ academicYearId: e.target.value })} className="input-base cursor-pointer">
            <option value="">Not assigned</option>
            {years.map((y) => (
              <option key={y.id} value={y.id}>{y.name}</option>
            ))}
          </select>
          {years.length === 0 ? (
            <p className="mt-1.5 text-[11.5px] text-amber-300/80">
              No academic years exist yet - you can add them in <Link href="/admin/settings" className="underline hover:text-amber-200">Settings</Link>.
            </p>
          ) : null}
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

export function CoursesClient({ initialCourses, years }: { initialCourses: CourseRow[]; years: YearOpt[] }) {
  const router = useRouter();
  const toast = useToast();
  const [courses, setCourses] = useState<CourseRow[]>(initialCourses);
  const [query, setQuery] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CourseRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CourseRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const reload = useCallback(async (silent = true) => {
    if (silent) setRefreshing(true);
    try {
      const res = await api<{ courses: CourseRow[] }>("/api/admin/courses");
      setCourses(res.courses);
      router.refresh();
    } catch (e) {
      toast.error("Could not refresh courses", (e as Error).message);
    } finally {
      setRefreshing(false);
    }
  }, [router, toast]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courses.filter((c) => {
      const matchesQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.facultyName ?? "").toLowerCase().includes(q) ||
        (c.department ?? "").toLowerCase().includes(q);
      const matchesYear = !yearFilter || (yearFilter === "__none__" ? !c.academicYearId : c.academicYearId === yearFilter);
      return matchesQ && matchesYear;
    });
  }, [courses, query, yearFilter]);

  const totals = useMemo(
    () => ({
      courses: courses.length,
      batches: courses.reduce((a, c) => a + c._count.batches, 0),
      students: courses.reduce((a, c) => a + c._count.students, 0),
      faculty: new Set(courses.map((c) => c.facultyName).filter(Boolean)).size,
    }),
    [courses],
  );

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api<{ ok: boolean; note?: string }>(`/api/admin/courses/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Course deleted", res.note || `${deleteTarget.name} was removed.`);
      setDeleteTarget(null);
      await reload();
    } catch (e) {
      toast.error("Could not delete course", (e as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  const stats = [
    { label: "Courses", value: totals.courses, icon: BookOpen, tone: "border-violet-300/20 bg-violet-500/10 text-violet-200" },
    { label: "Batches across courses", value: totals.batches, icon: Layers, tone: "border-cyan-300/20 bg-cyan-500/10 text-cyan-200" },
    { label: "Students enrolled", value: totals.students, icon: Users, tone: "border-emerald-300/20 bg-emerald-500/10 text-emerald-200" },
    { label: "Faculty leads", value: totals.faculty, icon: GraduationCap, tone: "border-amber-300/20 bg-amber-500/10 text-amber-200" },
  ];

  return (
    <div>
      <AdminPageHeader
        eyebrow="Academics"
        icon={BookOpen}
        title="Courses"
        description="Programmes offered by the institution. Each course groups its batches and students, and provides the structure for audience targeting and performance breakdowns."
        actions={
          <>
            <button onClick={() => void reload(false)} disabled={refreshing} className="btn btn-ghost btn-sm">
              <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} /> Refresh
            </button>
            <button
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              className="btn btn-primary btn-sm"
            >
              <Plus className="h-4 w-4" /> Add course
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
            </div>
          </div>
        ))}
      </div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search courses, codes or faculty..." className="input-base !py-2 pl-9 text-[13px]" aria-label="Search courses" />
          {query ? (
            <button onClick={() => setQuery("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white" aria-label="Clear search">
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className="input-base !w-auto !py-2 text-[12.5px]" aria-label="Filter by academic year">
            <option value="">All academic years</option>
            {years.map((y) => (
              <option key={y.id} value={y.id}>{y.name}</option>
            ))}
            <option value="__none__">Not assigned</option>
          </select>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11.5px] font-medium text-slate-300">
            {filtered.length} of {courses.length} course{courses.length === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      {courses.length === 0 ? (
        <div className="glass rounded-3xl">
          <EmptyState
            icon={BookOpen}
            title="No courses yet"
            description="Add the programmes your institution offers, then create batches and assign students."
            action={
              <button
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
                className="btn btn-primary"
              >
                <Plus className="h-4 w-4" /> Add your first course
              </button>
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass rounded-3xl">
          <EmptyState
            icon={Search}
            title="No courses match your search"
            description="Try a different keyword or switch the academic year filter."
            action={
              <button
                onClick={() => {
                  setQuery("");
                  setYearFilter("");
                }}
                className="btn btn-ghost btn-sm"
              >
                Clear filters
              </button>
            }
          />
        </div>
      ) : (
        <Stagger className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {filtered.map((c, i) => {
              const accent = ACCENTS[i % ACCENTS.length];
              return (
                <StaggerItem key={c.id}>
                  <motion.article layout className="glass gradient-ring group relative flex h-full flex-col overflow-hidden rounded-3xl transition-transform duration-300 hover:-translate-y-1">
                    <div className={cn("h-1.5 w-full shrink-0 bg-gradient-to-r", accent)} />
                    <div className={cn("pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full bg-gradient-to-br opacity-20 blur-3xl transition-opacity duration-500 group-hover:opacity-40", accent)} />
                    <div className="relative flex flex-1 flex-col p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg", accent)}>
                            <BookOpen className="h-5 w-5" />
                          </span>
                          <div className="min-w-0">
                            <span className="inline-flex rounded-md border border-white/10 bg-white/[0.05] px-2 py-0.5 font-mono text-[10.5px] font-bold tracking-wider text-violet-200">{c.code}</span>
                            <h3 className="mt-1.5 font-display text-[16px] font-semibold leading-snug tracking-tight text-white">{c.name}</h3>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            onClick={() => {
                              setEditing(c);
                              setModalOpen(true);
                            }}
                            className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-slate-400 transition hover:border-violet-300/35 hover:bg-violet-500/10 hover:text-violet-200"
                            title="Edit course"
                            aria-label={`Edit ${c.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(c)}
                            className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-slate-400 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-200"
                            title="Delete course"
                            aria-label={`Delete ${c.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-[12.5px] leading-relaxed text-slate-400">
                        {c.description || "No description provided for this course."}
                      </p>

                      <div className="mt-4 space-y-1.5 text-[12px] text-slate-400">
                        <p className="flex items-center gap-2">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-sky-300" /> <span className="truncate">{c.department || "Department not set"}</span>
                        </p>
                        <p className="flex items-center gap-2">
                          <UserRound className="h-3.5 w-3.5 shrink-0 text-amber-300" /> <span className="truncate">{c.facultyName || "Faculty lead not set"}</span>
                        </p>
                        <p className="flex items-center gap-2">
                          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-emerald-300" /> <span className="truncate">{c.academicYear?.name ? `Academic year ${c.academicYear.name}` : "No academic year"}</span>
                        </p>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2.5">
                        <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5">
                          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            <Layers className="h-3 w-3 text-cyan-300" /> Batches
                          </p>
                          <p className="mt-1 font-display text-lg font-bold leading-none text-white tabular">{c._count.batches}</p>
                        </div>
                        <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5">
                          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            <Users className="h-3 w-3 text-emerald-300" /> Students
                          </p>
                          <p className="mt-1 font-display text-lg font-bold leading-none text-white tabular">{c._count.students}</p>
                        </div>
                      </div>

                      <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/[0.06] pt-4 text-[11.5px] text-slate-500" style={{ marginTop: "auto", paddingTop: "1rem" }}>
                        <span>Added {formatDate(c.createdAt)}</span>
                        <Link href={`/admin/batches?courseId=${c.id}`} className="inline-flex items-center gap-1 font-semibold text-violet-300 transition hover:text-violet-200">
                          View batches <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </motion.article>
                </StaggerItem>
              );
            })}
          </AnimatePresence>
        </Stagger>
      )}

      <p className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[11.5px] text-slate-600">
        <Pill tone="default">Tip</Pill>
        Deleting a course removes its batches and unassigns students, but keeps their feedback history. Manage academic years from Settings.
      </p>

      <CourseModal
        open={modalOpen}
        editing={editing}
        years={years}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSaved={() => void reload(false)}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete this course?"
        description={
          deleteTarget
            ? `${deleteTarget.name} (${deleteTarget.code}) will be removed along with its ${deleteTarget._count.batches} batch${deleteTarget._count.batches === 1 ? "" : "es"}. ${deleteTarget._count.students} student${deleteTarget._count.students === 1 ? "" : "s"} will be unassigned from the course, and forms targeting one of its batches lose that audience. This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete course"
      />
    </div>
  );
}
