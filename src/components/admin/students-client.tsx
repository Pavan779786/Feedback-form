"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  FileSpreadsheet,
  GraduationCap,
  History,
  Inbox,
  Layers,
  Mail,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  UploadCloud,
  UserCheck,
  UserPlus,
  UserRound,
  Users,
  UserX,
  X,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/shell";
import { Modal, ConfirmDialog } from "@/components/ui/overlays";
import { EmptyState, Pagination, Pill, TableSkeleton, ProgressBar } from "@/components/ui/misc";
import { AnimatedCounter, Reveal } from "@/components/ui/effects";
import { useToast } from "@/components/providers/toast-provider";
import { api, qs } from "@/lib/client";
import { cn, formatDate, formatDateTime, formatRating, timeAgo } from "@/lib/utils";
import { getTheme } from "@/lib/constants";
import type { StudentListItem } from "@/lib/types";

type CourseOpt = { id: string; name: string; code: string };
type BatchOpt = { id: string; name: string; courseId: string; courseCode?: string };

type StudentDetail = {
  id: string;
  name: string;
  email: string;
  rollNumber: string;
  phone: string | null;
  isActive: boolean;
  courseId: string | null;
  batchId: string | null;
  courseName: string | null;
  courseCode: string | null;
  batchName: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  stats: { submitted: number; pending: number; averageRating: number | null };
  history: {
    id: string;
    formId: string;
    formTitle: string;
    theme: string;
    anonymous: boolean;
    status: "SUBMITTED" | "IN_PROGRESS";
    startedAt: string;
    submittedAt: string | null;
    averageRating: number | null;
    answersCount: number;
  }[];
  pending: { id: string; title: string; deadline: string | null; theme: string; anonymous: boolean }[];
};

type ListResponse = { rows: StudentListItem[]; total: number; page: number; pageSize: number; pageCount: number };

type Overview = { total: number; active: number; inactive: number; submissions: number };

type FormState = {
  name: string;
  email: string;
  rollNumber: string;
  phone: string;
  courseId: string;
  batchId: string;
  password: string;
  isActive: boolean;
};

const EMPTY_FORM: FormState = { name: "", email: "", rollNumber: "", phone: "", courseId: "", batchId: "", password: "", isActive: true };

const SORTS: { value: "recent" | "name" | "roll"; label: string }[] = [
  { value: "recent", label: "Newest first" },
  { value: "name", label: "Name A–Z" },
  { value: "roll", label: "Roll number" },
];

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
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
      <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} className={cn("rounded-full bg-white shadow-md", checked ? "ml-[22px]" : "ml-[3px]")} style={{ height: 18, width: 18 }} />
    </button>
  );
}

/* ================================ Add / Edit =============================== */

function StudentFormModal({
  open,
  editing,
  onClose,
  onSaved,
  courses,
  batches,
}: {
  open: boolean;
  editing: StudentListItem | null;
  onClose: () => void;
  onSaved: () => void;
  courses: CourseOpt[];
  batches: BatchOpt[];
}) {
  const toast = useToast();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        name: editing.name,
        email: editing.email,
        rollNumber: editing.rollNumber,
        phone: editing.phone ?? "",
        courseId: editing.courseId ?? "",
        batchId: editing.batchId ?? "",
        password: "",
        isActive: editing.isActive,
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [open, editing]);

  const set = (p: Partial<FormState>) => setForm((f) => ({ ...f, ...p }));
  const courseBatches = useMemo(() => batches.filter((b) => b.courseId === form.courseId), [batches, form.courseId]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.name.trim().length < 2) return setError("Enter the student's full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError("Enter a valid email address.");
    if (form.rollNumber.trim().length < 2) return setError("Enter a roll number.");
    if (!editing && form.password && form.password.length < 6) return setError("Password must be at least 6 characters.");
    if (editing && form.password && form.password.length < 6) return setError("New password must be at least 6 characters.");
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        email: form.email.trim(),
        rollNumber: form.rollNumber.trim(),
        phone: form.phone.trim() || null,
        courseId: form.courseId || null,
        batchId: form.courseId ? form.batchId || null : null,
        isActive: form.isActive,
      };
      if (form.password.trim()) payload.password = form.password;
      if (editing) {
        await api(`/api/admin/students/${editing.id}`, { method: "PATCH", body: payload });
        toast.success("Student updated", `${form.name.trim()}'s record has been saved.`);
      } else {
        await api("/api/admin/students", { method: "POST", body: payload });
        toast.success("Student added", `${form.name.trim()} can now sign in${form.password ? "" : " with the default password Student@123"}.`);
      }
      onSaved();
      onClose();
    } catch (err) {
      const msg = (err as Error).message || "Could not save the student.";
      setError(msg);
      toast.error("Could not save student", msg);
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
      title={editing ? "Edit student" : "Add a new student"}
      description={editing ? "Update profile details, course or batch assignment and account status." : "Create a student account. They can sign in immediately with the credentials you set."}
      size="lg"
      accent="#8b5cf6"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="student-form" className="btn btn-primary" disabled={saving}>
            {saving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : editing ? <Pencil className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {saving ? "Saving..." : editing ? "Save changes" : "Add student"}
          </button>
        </>
      }
    >
      <form id="student-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sf-name" className="label">Full name</label>
            <input id="sf-name" value={form.name} onChange={(e) => set({ name: e.target.value })} className="input-base" placeholder="e.g. Ananya Iyer" maxLength={120} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="sf-roll" className="label">Roll number</label>
            <input id="sf-roll" value={form.rollNumber} onChange={(e) => set({ rollNumber: e.target.value })} className="input-base" placeholder="e.g. PP26CS099" maxLength={40} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="sf-email" className="label">College email</label>
            <input id="sf-email" type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} className="input-base" placeholder="name@student.pavanpolaka.com" maxLength={160} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="sf-phone" className="label">Phone <span className="text-slate-600">(optional)</span></label>
            <input id="sf-phone" value={form.phone} onChange={(e) => set({ phone: e.target.value })} className="input-base" placeholder="+91 98765 43210" maxLength={24} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="sf-course" className="label">Course</label>
            <select
              id="sf-course"
              value={form.courseId}
              onChange={(e) => set({ courseId: e.target.value, batchId: "" })}
              className="input-base cursor-pointer"
            >
              <option value="">Not assigned</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sf-batch" className="label">Batch</label>
            <select id="sf-batch" value={form.batchId} onChange={(e) => set({ batchId: e.target.value })} className="input-base cursor-pointer" disabled={!form.courseId}>
              <option value="">{form.courseId ? "Not assigned" : "Select a course first"}</option>
              {courseBatches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                  {b.courseCode ? ` (${b.courseCode})` : ""}
                </option>
              ))}
            </select>
            {form.courseId && courseBatches.length === 0 ? (
              <p className="mt-1 text-[11px] text-amber-300/80">This course has no batches yet. Add one from the Batches page.</p>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="sf-password" className="label">
            {editing ? "Reset password" : "Temporary password"}{" "}
            <span className="text-slate-600">({editing ? "leave blank to keep current" : "optional, defaults to Student@123"})</span>
          </label>
          <input
            id="sf-password"
            type="text"
            value={form.password}
            onChange={(e) => set({ password: e.target.value })}
            className="input-base"
            placeholder={editing ? "Enter a new password to reset" : "Student@123"}
            maxLength={100}
            autoComplete="new-password"
          />
          <p className="mt-1 text-[11px] text-slate-500">Minimum 6 characters. Share it with the student privately.</p>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3">
          <div>
            <p className="text-[13px] font-medium text-slate-100">Account active</p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500">Inactive students cannot sign in or receive feedback notifications, but their past responses are kept.</p>
          </div>
          <Switch checked={form.isActive} onChange={(v) => set({ isActive: v })} label="Account active" />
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

/* ================================== Import ================================ */

function ImportModal({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: () => void }) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ imported: number; skipped: number; total: number; errors: { row: number; message: string }[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFile(null);
    setResult(null);
    setError(null);
    setDragging(false);
  }, [open]);

  const pick = (f: File | null) => {
    setError(null);
    setResult(null);
    if (!f) return;
    const ok = /\.(csv|xlsx)$/i.test(f.name);
    if (!ok) return setError("Please choose a .csv or .xlsx file.");
    if (f.size > 5 * 1024 * 1024) return setError("File is too large. Maximum size is 5 MB.");
    setFile(f);
  };

  const upload = async () => {
    if (!file) return setError("Choose a file to import.");
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await api<{ imported: number; skipped: number; total: number; errors: { row: number; message: string }[] }>("/api/admin/students/import", {
        method: "POST",
        formData: fd,
      });
      setResult(res);
      if (res.imported > 0) {
        toast.success("Import complete", `${res.imported} student${res.imported === 1 ? "" : "s"} imported${res.skipped ? `, ${res.skipped} skipped` : ""}.`);
        onImported();
      } else {
        toast.warning("No students imported", res.skipped ? "Every row had an issue - see the report below." : "The file had no data rows.");
      }
    } catch (e) {
      const msg = (e as Error).message || "Could not import students.";
      setError(msg);
      toast.error("Import failed", msg);
    } finally {
      setBusy(false);
    }
  };

  const downloadTemplate = () => {
    const csv =
      "name,email,rollNumber,phone,course,batch,password\n" +
      "Ishita Verma,ishita.verma@student.pavanpolaka.com,PP26CS201,+91 98765 43210,CSE-301,CS-A-26,Student@123\n" +
      "Rohan Nair,rohan.nair@student.pavanpolaka.com,PP26IT201,+91 98765 43211,IT-302,IT-A-26,\n";
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "students-import-template.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title="Import students"
      description="Bulk-create student accounts from a CSV or Excel file. Existing emails and roll numbers are skipped automatically."
      size="lg"
      accent="#22d3ee"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={downloadTemplate}>
            <Download className="h-4 w-4" /> Download template
          </button>
          <span className="flex-1" />
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Close
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void upload()} disabled={busy || !file}>
            {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Upload className="h-4 w-4" />}
            {busy ? "Importing..." : "Import students"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files?.[0] ?? null);
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-9 text-center transition",
            dragging ? "border-cyan-300/60 bg-cyan-500/[0.08]" : "border-white/12 bg-white/[0.02] hover:border-cyan-300/40 hover:bg-cyan-500/[0.04]",
          )}
        >
          <span className="grid h-12 w-12 place-items-center rounded-2xl border border-cyan-300/20 bg-cyan-500/10 text-cyan-200">
            {file ? <FileSpreadsheet className="h-5 w-5" /> : <UploadCloud className="h-5 w-5" />}
          </span>
          <p className="mt-3 text-[13.5px] font-medium text-slate-100">{file ? file.name : dragging ? "Drop the file to upload" : "Click to choose a file, or drag and drop it here"}</p>
          <p className="mt-1 text-[11.5px] text-slate-500">
            {file ? `${(file.size / 1024).toFixed(1)} KB · click to replace` : "CSV or XLSX · up to 5 MB · max 2,000 rows"}
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={(e) => {
              pick(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-slate-400">Expected columns</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {[
              { k: "name", req: true },
              { k: "email", req: true },
              { k: "rollNumber", req: true },
              { k: "phone", req: false },
              { k: "course", req: false },
              { k: "batch", req: false },
              { k: "password", req: false },
            ].map((c) => (
              <span key={c.k} className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[11px] text-slate-300">
                {c.k}
                {c.req ? <span className="text-rose-300">*</span> : null}
              </span>
            ))}
          </div>
          <ul className="mt-3 space-y-1.5 text-[11.5px] leading-relaxed text-slate-500">
            <li>• Headers are flexible: <span className="text-slate-300">roll no</span>, <span className="text-slate-300">course code</span> or <span className="text-slate-300">batch code</span> are all recognised.</li>
            <li>• Course and batch can be given by code (e.g. <span className="text-slate-300">CSE-301</span>) or by full name. If the batch is provided, the course is derived from it.</li>
            <li>• Rows without a password get the default <span className="text-slate-300">Student@123</span>.</li>
            <li>• Invalid rows are skipped and listed with their row number; everything else still imports.</li>
          </ul>
        </div>

        {error ? (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
            <X className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
          </p>
        ) : null}

        <AnimatePresence>
          {result ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.025]"
            >
              <div className="grid grid-cols-3 divide-x divide-white/[0.06]">
                {[
                  { label: "Total rows", value: result.total, tone: "text-slate-100" },
                  { label: "Imported", value: result.imported, tone: "text-emerald-300" },
                  { label: "Skipped", value: result.skipped, tone: result.skipped ? "text-amber-300" : "text-slate-500" },
                ].map((s) => (
                  <div key={s.label} className="px-4 py-3.5 text-center">
                    <p className={cn("font-display text-2xl font-bold tabular", s.tone)}>{s.value}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{s.label}</p>
                  </div>
                ))}
              </div>
              {result.errors.length > 0 ? (
                <div className="border-t border-white/[0.06] p-3">
                  <p className="mb-2 px-1 text-[11.5px] font-semibold text-amber-200">Rows that were skipped</p>
                  <ul className="max-h-44 space-y-1 overflow-y-auto pr-1">
                    {result.errors.map((er, i) => (
                      <li key={i} className="flex items-start gap-2 rounded-lg bg-amber-500/[0.06] px-2.5 py-1.5 text-[11.5px] text-amber-100/90">
                        <span className="shrink-0 font-mono text-[10.5px] text-amber-300/80">Row {er.row}</span>
                        <span className="min-w-0 break-words">{er.message}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </Modal>
  );
}

/* ================================== Detail ================================ */

function DetailModal({ id, onClose, onEdit }: { id: string | null; onClose: () => void; onEdit: (s: StudentListItem) => void }) {
  const [detail, setDetail] = useState<StudentDetail | null>(null);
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
    api<{ student: StudentDetail }>(`/api/admin/students/${id}`)
      .then((res) => {
        if (!cancelled) setDetail(res.student);
      })
      .catch((e) => {
        if (!cancelled) setError((e as Error).message || "Could not load the student.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const toListItem = (d: StudentDetail): StudentListItem => ({
    id: d.id,
    name: d.name,
    email: d.email,
    rollNumber: d.rollNumber,
    phone: d.phone,
    isActive: d.isActive,
    courseId: d.courseId,
    batchId: d.batchId,
    courseName: d.courseName,
    courseCode: d.courseCode,
    batchName: d.batchName,
    lastLoginAt: d.lastLoginAt,
    createdAt: d.createdAt,
    submissions: d.stats.submitted,
    pending: d.stats.pending,
    avgRating: d.stats.averageRating,
  });

  return (
    <Modal open={!!id} onClose={onClose} title={detail ? detail.name : "Student profile"} description={detail ? `${detail.rollNumber} · ${detail.email}` : "Loading student record..."} size="lg" accent="#8b5cf6">
      {loading ? (
        <div className="space-y-3">
          <div className="skeleton h-24 w-full" />
          <div className="skeleton h-20 w-full" />
          <div className="skeleton h-32 w-full" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-400/25 bg-rose-500/10 px-4 py-6 text-center">
          <p className="text-[13px] font-medium text-rose-200">{error}</p>
          <button onClick={onClose} className="btn btn-ghost btn-sm mt-3">Close</button>
        </div>
      ) : detail ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-500/40 via-indigo-500/30 to-cyan-400/30 font-display text-lg font-bold text-white">
              {detail.name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("")}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {detail.isActive ? (
                  <Pill tone="emerald"><CheckCircle2 className="h-3 w-3" /> Active</Pill>
                ) : (
                  <Pill tone="rose"><UserX className="h-3 w-3" /> Inactive</Pill>
                )}
                <Pill tone="violet"><GraduationCap className="h-3 w-3" /> {detail.courseCode ? `${detail.courseCode} · ${detail.courseName}` : "No course"}</Pill>
                {detail.batchName ? <Pill tone="cyan"><Layers className="h-3 w-3" /> {detail.batchName}</Pill> : null}
              </div>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-400">
                <span className="inline-flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> {detail.email}</span>
                {detail.phone ? <span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {detail.phone}</span> : null}
              </p>
              <p className="mt-1 text-[11.5px] text-slate-500">
                Joined {formatDate(detail.createdAt)} · Last sign-in {detail.lastLoginAt ? timeAgo(detail.lastLoginAt) : "never"}
              </p>
            </div>
            <button onClick={() => onEdit(toListItem(detail))} className="btn btn-ghost btn-sm">
              <Pencil className="h-3.5 w-3.5" /> Edit
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Submitted", value: detail.stats.submitted, icon: CheckCircle2, tone: "text-emerald-300 border-emerald-400/20 bg-emerald-500/10" },
              { label: "Pending now", value: detail.stats.pending, icon: CalendarClock, tone: "text-amber-300 border-amber-400/20 bg-amber-500/10" },
              { label: "Avg rating", value: detail.stats.averageRating !== null ? formatRating(detail.stats.averageRating, 2) : "—", icon: Star, tone: "text-violet-300 border-violet-400/20 bg-violet-500/10" },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3.5">
                <span className={cn("inline-grid h-8 w-8 place-items-center rounded-xl border", s.tone)}>
                  <s.icon className="h-4 w-4" />
                </span>
                <p className="mt-2.5 font-display text-xl font-bold leading-none text-white tabular">{s.value}</p>
                <p className="mt-1 text-[11.5px] text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>

          {detail.pending.length > 0 ? (
            <div>
              <h4 className="mb-2.5 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-amber-200/90">
                <Inbox className="h-3.5 w-3.5" /> Awaiting response ({detail.pending.length})
              </h4>
              <ul className="space-y-2">
                {detail.pending.map((p) => {
                  const th = getTheme(p.theme);
                  return (
                    <li key={p.id} className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-2.5">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: th.accent }} />
                      <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-slate-200">{p.title}</span>
                      <span className="shrink-0 text-[11px] text-slate-500">{p.deadline ? `Due ${formatDate(p.deadline)}` : "No deadline"}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          <div>
            <h4 className="mb-2.5 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-slate-400">
              <History className="h-3.5 w-3.5" /> Feedback history ({detail.history.length})
            </h4>
            {detail.history.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-[12.5px] text-slate-500">
                No feedback submissions yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {detail.history.map((h) => {
                  const th = getTheme(h.theme);
                  return (
                    <li key={h.id} className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-3">
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white" style={{ background: th.gradient }}>
                        <BookOpen className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-medium text-slate-100">{h.formTitle}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {h.status === "SUBMITTED" ? `Submitted ${formatDateTime(h.submittedAt)}` : `In progress · started ${formatDate(h.startedAt)}`} · {h.answersCount} answer{h.answersCount === 1 ? "" : "s"}
                          {h.anonymous ? " · anonymous form" : ""}
                        </p>
                      </div>
                      {h.status === "SUBMITTED" ? (
                        <span className="shrink-0 rounded-full border border-amber-400/20 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                          {h.averageRating !== null ? `${formatRating(h.averageRating, 1)} ★` : "—"}
                        </span>
                      ) : (
                        <Pill tone="amber">In progress</Pill>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

/* ================================= Main client ============================ */

export function StudentsClient({
  courses,
  batches,
  overview,
  initialCourseId = "",
  initialBatchId = "",
}: {
  courses: CourseOpt[];
  batches: BatchOpt[];
  overview: Overview;
  initialCourseId?: string;
  initialBatchId?: string;
}) {
  const router = useRouter();
  const toast = useToast();

  const [rows, setRows] = useState<StudentListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [courseId, setCourseId] = useState(initialCourseId);
  const [batchId, setBatchId] = useState(initialBatchId);
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [sort, setSort] = useState<"recent" | "name" | "roll">("recent");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StudentListItem | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentListItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const reqSeq = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 320);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(
    async (silent = false) => {
      const seq = ++reqSeq.current;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setListError(null);
      try {
        const res = await api<ListResponse>(
          `/api/admin/students${qs({ search, courseId, batchId, status, sort, page, pageSize })}`,
        );
        if (seq !== reqSeq.current) return;
        setRows(res.rows);
        setTotal(res.total);
        setPageCount(res.pageCount);
        if (res.page !== page) setPage(res.page);
      } catch (e) {
        if (seq !== reqSeq.current) return;
        setListError((e as Error).message || "Could not load students.");
      } finally {
        if (seq === reqSeq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [search, courseId, batchId, status, sort, page, pageSize],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = useCallback(() => {
    void load(true);
    router.refresh();
  }, [load, router]);

  const filterBatches = useMemo(() => (courseId ? batches.filter((b) => b.courseId === courseId) : batches), [batches, courseId]);
  const filtersActive = !!(search || courseId || batchId || status !== "all" || sort !== "recent");
  const activePct = overview.total ? overview.active / overview.total : 0;

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setCourseId("");
    setBatchId("");
    setStatus("all");
    setSort("recent");
    setPage(1);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/api/admin/students/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Student deleted", `${deleteTarget.name} and all their submissions were removed.`);
      setDeleteTarget(null);
      if (rows.length === 1 && page > 1) setPage((p) => p - 1);
      else refresh();
      router.refresh();
    } catch (e) {
      toast.error("Could not delete student", (e as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  const statCards = [
    { label: "Total students", value: overview.total, icon: Users, tone: "border-violet-300/20 bg-violet-500/10 text-violet-200", hint: `${courses.length} courses · ${batches.length} batches` },
    { label: "Active accounts", value: overview.active, icon: UserCheck, tone: "border-emerald-300/20 bg-emerald-500/10 text-emerald-200", hint: `${Math.round(activePct * 100)}% of all students` },
    { label: "Deactivated", value: overview.inactive, icon: UserX, tone: "border-rose-300/20 bg-rose-500/10 text-rose-200", hint: inboxHint(overview) },
    { label: "Feedback submissions", value: overview.submissions, icon: CheckCircle2, tone: "border-cyan-300/20 bg-cyan-500/10 text-cyan-200", hint: "Submitted responses on record" },
  ];

  return (
    <div>
      <AdminPageHeader
        eyebrow="People"
        icon={Users}
        title="Students"
        description="Manage student accounts, course and batch assignments, and see each student's feedback participation. Add students one at a time or import them in bulk."
        actions={
          <>
            <button onClick={() => setImportOpen(true)} className="btn btn-ghost btn-sm">
              <Upload className="h-4 w-4" /> Import
            </button>
            <button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="btn btn-primary btn-sm"
            >
              <UserPlus className="h-4 w-4" /> Add student
            </button>
          </>
        }
      />

      <Reveal>
        <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {statCards.map((s) => (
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
      </Reveal>

      <div className="glass overflow-hidden rounded-3xl">
        {/* Toolbar */}
        <div className="space-y-3 border-b border-white/[0.06] p-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1 xl:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search name, email or roll number..."
                  className="input-base !py-2 pl-9 text-[13px]"
                  aria-label="Search students"
                />
                {searchInput ? (
                  <button onClick={() => setSearchInput("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white" aria-label="Clear search">
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              <select
                value={courseId}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setBatchId("");
                  setPage(1);
                }}
                className="input-base !w-auto !py-2 text-[12.5px]"
                aria-label="Filter by course"
              >
                <option value="">All courses</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.code} · {c.name}</option>
                ))}
              </select>

              <select
                value={batchId}
                onChange={(e) => {
                  setBatchId(e.target.value);
                  setPage(1);
                }}
                className="input-base !w-auto !py-2 text-[12.5px]"
                aria-label="Filter by batch"
              >
                <option value="">All batches</option>
                {filterBatches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>

              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as typeof sort);
                  setPage(1);
                }}
                className="input-base !w-auto !py-2 text-[12.5px]"
                aria-label="Sort students"
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl border border-white/[0.07] bg-white/[0.025] p-1">
                {(
                  [
                    { key: "all" as const, label: "All" },
                    { key: "active" as const, label: "Active" },
                    { key: "inactive" as const, label: "Inactive" },
                  ]
                ).map((t) => (
                  <button
                    key={t.key}
                    onClick={() => {
                      setStatus(t.key);
                      setPage(1);
                    }}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-[12px] font-semibold transition",
                      status === t.key ? "bg-gradient-to-r from-violet-500 to-indigo-500 text-white shadow-lg shadow-violet-500/25" : "text-slate-400 hover:text-white",
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button onClick={() => void load(true)} disabled={refreshing} className="btn btn-ghost btn-sm" aria-label="Refresh students">
                <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
              </button>
            </div>
          </div>
        </div>

        {/* Body */}
        {loading ? (
          <TableSkeleton rows={6} cols={7} />
        ) : listError ? (
          <EmptyState
            icon={X}
            title="Could not load students"
            description={listError}
            action={
              <button onClick={() => void load()} className="btn btn-primary btn-sm">
                <RefreshCw className="h-3.5 w-3.5" /> Try again
              </button>
            }
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Users}
            title={filtersActive ? "No students match these filters" : "No students yet"}
            description={
              filtersActive
                ? "Try a different search term or clear the filters to see everyone."
                : "Add your first student or import a CSV/XLSX roster to get started."
            }
            action={
              filtersActive ? (
                <button onClick={clearFilters} className="btn btn-ghost btn-sm">Clear filters</button>
              ) : (
                <button
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                  className="btn btn-primary btn-sm"
                >
                  <UserPlus className="h-4 w-4" /> Add student
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base min-w-[980px]">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Roll number</th>
                  <th>Course &amp; batch</th>
                  <th>Status</th>
                  <th className="text-center">Submitted</th>
                  <th className="text-center">Pending</th>
                  <th>Avg rating</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {rows.map((s) => (
                    <motion.tr
                      key={s.id}
                      layout
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -12 }}
                      transition={{ duration: 0.2 }}
                    >
                      <td>
                        <button onClick={() => setDetailId(s.id)} className="group flex items-center gap-3 text-left">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500/35 via-indigo-500/25 to-cyan-400/25 text-[11px] font-bold text-white">
                            {s.name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("")}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-medium text-slate-100 group-hover:text-white">{s.name}</span>
                            <span className="block truncate text-[11.5px] text-slate-500">{s.email}</span>
                          </span>
                        </button>
                      </td>
                      <td className="whitespace-nowrap font-mono text-[12px] text-slate-300">{s.rollNumber}</td>
                      <td>
                        {s.courseCode || s.batchName ? (
                          <div className="space-y-1">
                            {s.courseCode ? (
                              <span className="block text-[12.5px] text-slate-200">
                                <span className="mr-1.5 rounded bg-violet-500/15 px-1.5 py-0.5 text-[10.5px] font-bold text-violet-200">{s.courseCode}</span>
                                {s.courseName}
                              </span>
                            ) : null}
                            {s.batchName ? (
                              <span className="flex items-center gap-1 text-[11.5px] text-slate-500">
                                <Layers className="h-3 w-3" /> {s.batchName}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-[12px] text-slate-600">Not assigned</span>
                        )}
                      </td>
                      <td>
                        {s.isActive ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-rose-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-400" /> Inactive
                          </span>
                        )}
                      </td>
                      <td className="text-center">
                        <span className="inline-grid h-7 min-w-7 place-items-center rounded-lg border border-emerald-400/15 bg-emerald-500/[0.08] px-2 text-[12px] font-semibold text-emerald-200 tabular">{s.submissions}</span>
                      </td>
                      <td className="text-center">
                        {s.pending > 0 ? (
                          <span className="inline-grid h-7 min-w-7 place-items-center rounded-lg border border-amber-400/20 bg-amber-500/10 px-2 text-[12px] font-semibold text-amber-200 tabular">{s.pending}</span>
                        ) : (
                          <span className="inline-grid h-7 min-w-7 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 text-[12px] text-slate-500 tabular">0</span>
                        )}
                      </td>
                      <td>
                        {s.avgRating !== null ? (
                          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-amber-200">
                            <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" /> {formatRating(s.avgRating, 2)}
                            <span className="text-[10.5px] font-normal text-slate-500">/5</span>
                          </span>
                        ) : (
                          <span className="text-[12px] text-slate-600">—</span>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => setDetailId(s.id)} className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-slate-400 transition hover:border-white/20 hover:text-white" title="View profile & history" aria-label={`View ${s.name}`}>
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setEditing(s);
                              setFormOpen(true);
                            }}
                            className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-slate-400 transition hover:border-violet-300/35 hover:bg-violet-500/10 hover:text-violet-200"
                            title="Edit student"
                            aria-label={`Edit ${s.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(s)}
                            className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-slate-400 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-200"
                            title="Delete student"
                            aria-label={`Delete ${s.name}`}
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
              {filtersActive ? (
                <button onClick={clearFilters} className="ml-1 text-violet-300 hover:text-violet-200">Clear filters</button>
              ) : null}
            </div>
            <Pagination page={page} pageCount={pageCount} total={total} onChange={setPage} />
          </div>
        ) : null}
      </div>

      <StudentFormModal
        open={formOpen}
        editing={editing}
        courses={courses}
        batches={batches}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={refresh}
      />
      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} onImported={refresh} />
      <DetailModal
        id={detailId}
        onClose={() => setDetailId(null)}
        onEdit={(s) => {
          setDetailId(null);
          setEditing(s);
          setFormOpen(true);
        }}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete this student?"
        description={
          deleteTarget
            ? `${deleteTarget.name} (${deleteTarget.rollNumber}) will be permanently removed along with their ${deleteTarget.submissions} submitted response${deleteTarget.submissions === 1 ? "" : "s"}, saved drafts and notifications. This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete student"
      />
    </div>
  );
}

function inboxHint(o: Overview) {
  return o.inactive ? "Cannot sign in or be notified" : "Every account is active";
}
