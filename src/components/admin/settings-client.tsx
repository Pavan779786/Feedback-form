"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  BadgeCheck,
  CalendarDays,
  CalendarRange,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileDown,
  GraduationCap,
  History,
  Info,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/shell";
import { Modal, ConfirmDialog } from "@/components/ui/overlays";
import { EmptyState, Pill } from "@/components/ui/misc";
import { Reveal } from "@/components/ui/effects";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/client";
import { cn, formatDate, formatDateTime, timeAgo, toDayInput } from "@/lib/utils";

/* --------------------------------- types --------------------------------- */

export type AdminProfile = { id: string; name: string; email: string; role: string; createdAt?: string };

export type YearRow = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  createdAt?: string;
  _count: { courses: number; batches: number };
};

export type AuditRow = {
  id: string;
  actorType: string;
  actorName: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  meta: Record<string, unknown> | null;
  createdAt: string;
};

type Tab = "profile" | "security" | "years" | "activity";

type YearForm = { name: string; startDate: string; endDate: string; isActive: boolean };

/* -------------------------------- helpers -------------------------------- */

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "A";
}

function auditVisual(action: string): { icon: typeof Activity; tone: string } {
  const a = action.toLowerCase();
  if (a.includes("password")) return { icon: KeyRound, tone: "border-amber-400/25 bg-amber-500/10 text-amber-200" };
  if (a.startsWith("delete")) return { icon: Trash2, tone: "border-rose-400/25 bg-rose-500/10 text-rose-200" };
  if (a.startsWith("sent")) return { icon: Megaphone, tone: "border-cyan-400/25 bg-cyan-500/10 text-cyan-200" };
  if (a.startsWith("export")) return { icon: FileDown, tone: "border-sky-400/25 bg-sky-500/10 text-sky-200" };
  if (a.includes("import")) return { icon: Upload, tone: "border-emerald-400/25 bg-emerald-500/10 text-emerald-200" };
  if (a.includes("publish") || a.includes("reopen")) return { icon: Rocket, tone: "border-violet-400/25 bg-violet-500/10 text-violet-200" };
  if (a.startsWith("submit")) return { icon: CheckCircle2, tone: "border-emerald-400/25 bg-emerald-500/10 text-emerald-200" };
  if (a.startsWith("created") || a.startsWith("added")) return { icon: Plus, tone: "border-emerald-400/25 bg-emerald-500/10 text-emerald-200" };
  if (a.startsWith("updated") || a.startsWith("changed") || a.startsWith("reordered")) return { icon: Pencil, tone: "border-sky-400/25 bg-sky-500/10 text-sky-200" };
  if (a.startsWith("login") || a.startsWith("sign")) return { icon: ShieldCheck, tone: "border-slate-400/20 bg-slate-500/10 text-slate-300" };
  return { icon: Activity, tone: "border-violet-400/25 bg-violet-500/10 text-violet-200" };
}

function actorTone(type: string) {
  if (type === "ADMIN") return "border-violet-400/25 bg-violet-500/10 text-violet-200";
  if (type === "STUDENT") return "border-cyan-400/25 bg-cyan-500/10 text-cyan-200";
  if (type === "SYSTEM") return "border-slate-400/20 bg-slate-500/10 text-slate-300";
  return "border-white/10 bg-white/[0.04] text-slate-300";
}

function metaSummary(meta: Record<string, unknown> | null): string[] {
  if (!meta) return [];
  const out: string[] = [];
  for (const [k, v] of Object.entries(meta)) {
    if (v === null || v === undefined || v === "") continue;
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      const label = k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
      const val = typeof v === "boolean" ? (v ? "Yes" : "No") : String(v);
      out.push(`${label}: ${val.length > 70 ? `${val.slice(0, 67)}…` : val}`);
    }
    if (out.length >= 6) break;
  }
  return out;
}

/* ------------------------------ Profile tab ------------------------------ */

function ProfilePanel({ admin, onUpdated }: { admin: AdminProfile; onUpdated: (a: AdminProfile) => void }) {
  const toast = useToast();
  const router = useRouter();
  const [name, setName] = useState(admin.name);
  const [email, setEmail] = useState(admin.email);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = name.trim() !== admin.name || email.trim().toLowerCase() !== admin.email.toLowerCase();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError("Enter your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("Enter a valid email address.");
    setSaving(true);
    try {
      const res = await api<{ admin: AdminProfile }>("/api/admin/settings/profile", {
        method: "PATCH",
        body: { name: name.trim(), email: email.trim().toLowerCase() },
      });
      onUpdated(res.admin);
      setName(res.admin.name);
      setEmail(res.admin.email);
      toast.success("Profile updated", "Your admin name and sign-in email have been saved.");
      router.refresh();
    } catch (err) {
      const msg = (err as Error).message || "Could not update your profile.";
      setError(msg);
      toast.error("Could not update profile", msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <form onSubmit={submit} noValidate className="glass overflow-hidden rounded-3xl">
        <div className="relative h-24 overflow-hidden bg-gradient-to-r from-violet-600/50 via-indigo-600/40 to-cyan-500/30">
          <div className="absolute inset-0 bg-grid opacity-40" />
          <div className="absolute -right-10 -top-16 h-44 w-44 rounded-full bg-cyan-400/30 blur-3xl" />
          <div className="absolute -left-10 -bottom-20 h-44 w-44 rounded-full bg-violet-400/30 blur-3xl" />
        </div>
        <div className="px-5 pb-6 sm:px-6">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-3">
            <span className="grid h-20 w-20 place-items-center rounded-3xl border-4 border-[#0b1020] bg-gradient-to-br from-violet-500 via-indigo-500 to-cyan-400 font-display text-2xl font-bold text-white shadow-xl shadow-violet-500/30">
              {initials(admin.name)}
            </span>
            <span className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[11.5px] font-semibold text-emerald-200">
              <BadgeCheck className="h-3.5 w-3.5" /> {admin.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"}
            </span>
          </div>

          <h2 className="mt-4 font-display text-[17px] font-semibold tracking-tight text-white">Personal information</h2>
          <p className="mt-0.5 text-[12.5px] text-slate-400">This is how you appear in activity logs and exports.</p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pf-name" className="label">Full name</label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="pf-name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError(null);
                  }}
                  className="input-base pl-9"
                  placeholder="Your full name"
                  maxLength={120}
                  autoComplete="name"
                />
              </div>
            </div>
            <div>
              <label htmlFor="pf-email" className="label">Sign-in email</label>
              <div className="relative">
                <ShieldCheck className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="pf-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  className="input-base pl-9"
                  placeholder="you@institution.edu"
                  maxLength={160}
                  autoComplete="email"
                />
              </div>
            </div>
          </div>

          {error ? (
            <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
              <X className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
            </p>
          ) : null}

          <div className="mt-5 flex flex-col-reverse gap-2 border-t border-white/[0.06] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-1.5 text-[11.5px] text-slate-500">
              <Info className="h-3.5 w-3.5" /> Changing your email updates your sign-in immediately.
            </p>
            <button type="submit" disabled={saving || !dirty} className="btn btn-primary px-5 py-2.5 text-[13px] disabled:opacity-50">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-4">
        <div className="glass rounded-3xl p-5">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-violet-300/25 bg-violet-500/10 text-violet-200">
              <ShieldCheck className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-[13px] font-semibold text-white">Admin session</p>
              <p className="text-[11.5px] text-slate-500">Signed in securely</p>
            </div>
          </div>
          <dl className="mt-4 space-y-2.5 text-[12px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Email</dt>
              <dd className="truncate font-medium text-slate-200">{admin.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Role</dt>
              <dd className="font-medium text-slate-200">{admin.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"}</dd>
            </div>
            {admin.createdAt ? (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Member since</dt>
                <dd className="font-medium text-slate-200">{formatDate(admin.createdAt)}</dd>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Session length</dt>
              <dd className="font-medium text-slate-200">7 days · httpOnly cookie</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-3xl border border-white/[0.07] bg-white/[0.02] p-5">
          <p className="flex items-center gap-2 text-[12.5px] font-semibold text-slate-200">
            <Lock className="h-4 w-4 text-emerald-300" /> Security tips
          </p>
          <ul className="mt-2.5 space-y-1.5 text-[11.5px] leading-relaxed text-slate-400">
            <li>• Use a unique password of at least 8 characters with mixed case, numbers and symbols.</li>
            <li>• Change the demo password before sharing this workspace.</li>
            <li>• Sign out when you finish on a shared computer.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Security tab ----------------------------- */

function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
  label,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoComplete: string;
  label: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <div className="relative">
        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="input-base px-9"
          placeholder={placeholder}
          maxLength={100}
          autoComplete={autoComplete}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-white"
          aria-label={show ? "Hide password" : "Show password"}
          tabIndex={-1}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

function SecurityPanel() {
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rules = [
    { label: "At least 8 characters", ok: next.length >= 8 },
    { label: "Contains a letter and a number", ok: /[A-Za-z]/.test(next) && /\d/.test(next) },
    { label: "Different from current password", ok: next.length > 0 && next !== current },
    { label: "Passwords match", ok: next.length > 0 && next === confirm },
  ];

  const strength = rules.filter((r) => r.ok).length;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!current) return setError("Enter your current password.");
    if (next.length < 8) return setError("New password must be at least 8 characters.");
    if (next === current) return setError("New password must be different from your current password.");
    if (next !== confirm) return setError("The new passwords do not match.");
    setSaving(true);
    try {
      await api("/api/admin/settings/password", { method: "POST", body: { currentPassword: current, newPassword: next } });
      toast.success("Password changed", "Use your new password the next time you sign in.");
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      const msg = (err as Error).message || "Could not change your password.";
      setError(msg);
      toast.error("Password not changed", msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <form onSubmit={submit} noValidate className="glass overflow-hidden rounded-3xl">
        <div className="flex items-start gap-3 border-b border-white/[0.06] p-5 sm:px-6">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-amber-300/25 bg-amber-500/10 text-amber-200">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-[16px] font-semibold tracking-tight text-white">Change password</h2>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-400">
              Choose a strong password that you don&apos;t use on any other site. You&apos;ll stay signed in on this device after changing it.
            </p>
          </div>
        </div>
        <div className="space-y-4 p-5 sm:p-6">
          <PasswordInput id="pw-current" label="Current password" value={current} onChange={(v) => { setCurrent(v); setError(null); }} placeholder="Enter your current password" autoComplete="current-password" />
          <div className="grid gap-4 sm:grid-cols-2">
            <PasswordInput id="pw-new" label="New password" value={next} onChange={(v) => { setNext(v); setError(null); }} placeholder="At least 8 characters" autoComplete="new-password" />
            <PasswordInput id="pw-confirm" label="Confirm new password" value={confirm} onChange={(v) => { setConfirm(v); setError(null); }} placeholder="Repeat the new password" autoComplete="new-password" />
          </div>

          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Password strength</span>
              <div className="flex items-center gap-1.5">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={cn(
                      "h-1.5 w-9 rounded-full transition-colors",
                      i < strength ? (strength <= 1 ? "bg-rose-400" : strength === 2 ? "bg-amber-400" : strength === 3 ? "bg-sky-400" : "bg-emerald-400") : "bg-white/[0.08]",
                    )}
                  />
                ))}
              </div>
            </div>
            <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
              {rules.map((r) => (
                <li key={r.label} className={cn("flex items-center gap-1.5 text-[11.5px] transition-colors", r.ok ? "text-emerald-300" : "text-slate-500")}>
                  <span className={cn("grid h-4 w-4 place-items-center rounded-full border", r.ok ? "border-emerald-400/40 bg-emerald-500/15" : "border-white/10 bg-white/[0.03]")}>
                    {r.ok ? <Check className="h-2.5 w-2.5" /> : null}
                  </span>
                  {r.label}
                </li>
              ))}
            </ul>
          </div>

          {error ? (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
              <X className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 border-t border-white/[0.06] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-1.5 text-[11.5px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300/80" /> Hashed with bcrypt before storage
            </p>
            <button type="submit" disabled={saving} className="btn btn-primary px-5 py-2.5 text-[13px]">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              {saving ? "Updating..." : "Update password"}
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-4">
        <div className="rounded-3xl border border-amber-400/20 bg-amber-500/[0.06] p-5">
          <p className="flex items-center gap-2 text-[12.5px] font-semibold text-amber-200">
            <ShieldCheck className="h-4 w-4" /> Demo credentials
          </p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-amber-100/70">
            This workspace ships with a seeded admin account. Change the password here if you deploy it anywhere public.
          </p>
          <div className="mt-3 space-y-1.5 rounded-2xl border border-amber-400/15 bg-black/20 px-3.5 py-3 font-mono text-[11.5px] text-amber-100/90">
            <p>admin@pavanpolaka.com</p>
            <p className="text-amber-200/60">Admin@123</p>
          </div>
        </div>
        <div className="rounded-3xl border border-white/[0.07] bg-white/[0.02] p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">How it works</p>
          <ul className="mt-2.5 space-y-1.5 text-[11.5px] leading-relaxed text-slate-400">
            <li>• Passwords are hashed with bcrypt; we never store or display the plain text.</li>
            <li>• Your current password is verified before any change is accepted.</li>
            <li>• Every password change is recorded in the activity log.</li>
            <li>• Repeated failed sign-in attempts are throttled automatically.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------- Academic years tab -------------------------- */

function YearModal({
  open,
  editing,
  onClose,
  onSaved,
}: {
  open: boolean;
  editing: YearRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState<YearForm>({ name: "", startDate: "", endDate: "", isActive: false });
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
          startDate: toDayInput(editing.startDate),
          endDate: toDayInput(editing.endDate),
          isActive: editing.isActive,
        });
      } else {
        const y = new Date().getFullYear();
        setForm({
          name: `${y}-${String(y + 1).slice(2)}`,
          startDate: `${y}-08-01`,
          endDate: `${y + 1}-06-30`,
          isActive: false,
        });
      }
      setError(null);
    }
  }

  const set = (p: Partial<YearForm>) => {
    setForm((f) => ({ ...f, ...p }));
    setError(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.name.trim().length < 4) return setError("Academic year name is required (e.g. 2026-27).");
    if (!form.startDate || !form.endDate) return setError("Both start and end dates are required.");
    if (new Date(form.startDate) >= new Date(form.endDate)) return setError("End date must be after the start date.");
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        startDate: new Date(form.startDate).toISOString(),
        endDate: new Date(form.endDate).toISOString(),
        isActive: form.isActive,
      };
      if (editing) {
        await api(`/api/admin/academic-years/${editing.id}`, { method: "PATCH", body: payload });
        toast.success("Academic year updated", `${payload.name} has been saved.`);
      } else {
        await api("/api/admin/academic-years", { method: "POST", body: payload });
        toast.success(
          "Academic year created",
          form.isActive ? `${payload.name} is now the active academic year.` : `${payload.name} is ready to be assigned to courses and batches.`,
        );
      }
      onSaved();
      onClose();
    } catch (err) {
      const msg = (err as Error).message || "Could not save the academic year.";
      setError(msg);
      toast.error("Could not save academic year", msg);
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
      title={editing ? "Edit academic year" : "Add academic year"}
      description={
        editing
          ? "Update the session dates, rename it, or make it the active year for courses and batches."
          : "Academic years group courses and batches by session. Only one year is active at a time."
      }
      size="md"
      accent="#8b5cf6"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" form="year-form" className="btn btn-primary" disabled={saving}>
            {saving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : editing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {saving ? "Saving..." : editing ? "Save changes" : "Create academic year"}
          </button>
        </>
      }
    >
      <form id="year-form" onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="yf-name" className="label">Name</label>
          <input id="yf-name" value={form.name} onChange={(e) => set({ name: e.target.value })} className="input-base" placeholder="e.g. 2026-27" maxLength={20} autoComplete="off" />
          <p className="mt-1 text-[11px] text-slate-500">Between 4 and 20 characters, shown across courses, batches and reports.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="yf-start" className="label">Start date</label>
            <input id="yf-start" type="date" value={form.startDate} onChange={(e) => set({ startDate: e.target.value })} className="input-base" style={{ colorScheme: "dark" }} />
          </div>
          <div>
            <label htmlFor="yf-end" className="label">End date</label>
            <input id="yf-end" type="date" value={form.endDate} onChange={(e) => set({ endDate: e.target.value })} className="input-base" style={{ colorScheme: "dark" }} />
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={form.isActive}
          onClick={() => set({ isActive: !form.isActive })}
          className="flex w-full items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3 text-left transition hover:border-white/15"
        >
          <span>
            <span className="block text-[13px] font-medium text-slate-100">Set as active academic year</span>
            <span className="mt-0.5 block text-[11.5px] leading-relaxed text-slate-500">New courses and batches default to the active year. Any other active year will be deactivated.</span>
          </span>
          <span className={cn("relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors", form.isActive ? "border-violet-300/40 bg-gradient-to-r from-violet-500 to-indigo-500" : "border-white/10 bg-white/[0.06]")}>
            <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} className={cn("rounded-full bg-white shadow-md", form.isActive ? "ml-[22px]" : "ml-[3px]")} style={{ height: 18, width: 18 }} />
          </span>
        </button>
        {error ? (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
            <X className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

function YearsPanel({ initialYears }: { initialYears: YearRow[] }) {
  const toast = useToast();
  const router = useRouter();
  const [years, setYears] = useState<YearRow[]>(initialYears);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<YearRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<YearRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const reload = useCallback(async (spin = true) => {
    if (spin) setRefreshing(true);
    try {
      const res = await api<{ years: YearRow[] }>("/api/admin/academic-years");
      setYears(res.years);
      router.refresh();
    } catch (e) {
      toast.error("Could not refresh academic years", (e as Error).message);
    } finally {
      setRefreshing(false);
    }
  }, [router, toast]);

  const activate = async (y: YearRow) => {
    setActivatingId(y.id);
    try {
      await api(`/api/admin/academic-years/${y.id}`, { method: "PATCH", body: { isActive: true } });
      setYears((prev) => prev.map((x) => ({ ...x, isActive: x.id === y.id })));
      toast.success("Active year updated", `${y.name} is now the active academic year.`);
      router.refresh();
    } catch (e) {
      toast.error("Could not activate academic year", (e as Error).message);
    } finally {
      setActivatingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/api/admin/academic-years/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Academic year deleted", `${deleteTarget.name} was removed. Linked courses and batches were kept but unassigned.`);
      setDeleteTarget(null);
      await reload(false);
    } catch (e) {
      toast.error("Could not delete academic year", (e as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  const activeYear = years.find((y) => y.isActive);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-[16px] font-semibold tracking-tight text-white">Academic years</h2>
          <p className="mt-0.5 text-[12.5px] text-slate-400">
            Sessions that structure your courses and batches.{" "}
            {activeYear ? (
              <>Current active year: <span className="font-medium text-violet-200">{activeYear.name}</span>.</>
            ) : (
              <span className="text-amber-300/90">No year is marked active yet.</span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
            <Plus className="h-4 w-4" /> Add academic year
          </button>
        </div>
      </div>

      {years.length === 0 ? (
        <div className="glass rounded-3xl">
          <EmptyState
            icon={CalendarRange}
            title="No academic years yet"
            description="Create a session like 2026-27 and mark it active so new courses and batches are grouped under it."
            action={
              <button
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
                className="btn btn-primary"
              >
                <Plus className="h-4 w-4" /> Add your first academic year
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {years.map((y) => (
              <motion.article
                key={y.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.2 }}
                className={cn(
                  "glass relative flex flex-col overflow-hidden rounded-3xl p-5",
                  y.isActive && "gradient-ring",
                )}
              >
                {y.isActive ? (
                  <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-violet-500/25 blur-3xl" />
                ) : null}
                <div className="relative flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl border", y.isActive ? "border-violet-300/30 bg-gradient-to-br from-violet-500/40 to-indigo-500/25 text-white" : "border-white/10 bg-white/[0.04] text-slate-300")}>
                      <CalendarRange className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-display text-[16px] font-semibold tracking-tight text-white">{y.name}</h3>
                      <p className="mt-0.5 text-[11.5px] text-slate-500">
                        {formatDate(y.startDate)} → {formatDate(y.endDate)}
                      </p>
                    </div>
                  </div>
                  {y.isActive ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" /> Active
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[11px] font-medium text-slate-500">Archived</span>
                  )}
                </div>

                <div className="relative mt-4 grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <GraduationCap className="h-3 w-3 text-violet-300" /> Courses
                    </p>
                    <p className="mt-1 font-display text-lg font-bold leading-none text-white tabular">{y._count.courses}</p>
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <Layers className="h-3 w-3 text-cyan-300" /> Batches
                    </p>
                    <p className="mt-1 font-display text-lg font-bold leading-none text-white tabular">{y._count.batches}</p>
                  </div>
                </div>

                <div className="relative mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-4">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditing(y);
                        setModalOpen(true);
                      }}
                      className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-2 text-slate-400 transition hover:border-violet-300/35 hover:bg-violet-500/10 hover:text-violet-200"
                      title="Edit academic year"
                      aria-label={`Edit ${y.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(y)}
                      className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-2 text-slate-400 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-200"
                      title="Delete academic year"
                      aria-label={`Delete ${y.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {!y.isActive ? (
                    <button
                      onClick={() => void activate(y)}
                      disabled={activatingId === y.id}
                      className="btn btn-ghost btn-sm disabled:opacity-60"
                    >
                      {activatingId === y.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                      Make active
                    </button>
                  ) : (
                    <span className="px-2 text-[11.5px] text-slate-500">In use</span>
                  )}
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </div>
      )}

      <p className="flex items-start justify-center gap-2 px-4 text-center text-[11.5px] leading-relaxed text-slate-600">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Deleting an academic year keeps its courses, batches and students, but leaves them without a session label.
      </p>

      <YearModal
        open={modalOpen}
        editing={editing}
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
        title="Delete this academic year?"
        description={
          deleteTarget
            ? `${deleteTarget.name} will be removed. Its ${deleteTarget._count.courses} course${deleteTarget._count.courses === 1 ? "" : "s"} and ${deleteTarget._count.batches} batch${deleteTarget._count.batches === 1 ? "es" : ""} will be kept but unassigned from this year. This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete academic year"
      />
    </div>
  );
}

/* ------------------------------ Activity tab ------------------------------ */

const ACTOR_FILTERS = [
  { key: "ALL", label: "Everyone" },
  { key: "ADMIN", label: "Admins" },
  { key: "STUDENT", label: "Students" },
  { key: "SYSTEM", label: "System" },
] as const;

function ActivityPanel({ logs }: { logs: AuditRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [actor, setActor] = useState<(typeof ACTOR_FILTERS)[number]["key"]>("ALL");
  const [limit, setLimit] = useState(25);
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((l) => {
      const matchActor = actor === "ALL" || l.actorType === actor;
      const matchQ =
        !q ||
        l.action.toLowerCase().includes(q) ||
        l.actorName.toLowerCase().includes(q) ||
        (l.entityType ?? "").toLowerCase().includes(q);
      return matchActor && matchQ;
    });
  }, [logs, query, actor]);

  const visible = filtered.slice(0, limit);
  const hasFilters = !!query || actor !== "ALL";

  const refresh = async () => {
    setRefreshing(true);
    router.refresh();
    // Give the server component a beat to stream the fresh props in.
    await new Promise((r) => setTimeout(r, 800));
    setRefreshing(false);
    toast.info("Activity log refreshed", "Showing the latest recorded actions from the database.");
  };

  return (
    <div className="glass overflow-hidden rounded-3xl">
      <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 xl:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(25);
              }}
              placeholder="Search action, actor or entity..."
              className="input-base !py-2 pl-9 text-[13px]"
              aria-label="Search activity log"
            />
            {query ? (
              <button onClick={() => setQuery("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white" aria-label="Clear search">
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.07] bg-white/[0.025] p-1">
            {ACTOR_FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => {
                  setActor(f.key);
                  setLimit(25);
                }}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-[12px] font-semibold transition",
                  actor === f.key ? "bg-white/[0.09] text-white" : "text-slate-400 hover:text-white",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11.5px] font-medium text-slate-300">
            {filtered.length} event{filtered.length === 1 ? "" : "s"}
          </span>
          <button onClick={() => void refresh()} disabled={refreshing} className="btn btn-ghost btn-sm">
            <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} /> Refresh
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={History}
          title={logs.length === 0 ? "No activity recorded yet" : "No events match these filters"}
          description={
            logs.length === 0
              ? "Admin and student actions — logins, form changes, submissions, imports and exports — are recorded here automatically."
              : "Try a different keyword or switch the actor filter."
          }
          action={
            hasFilters ? (
              <button
                onClick={() => {
                  setQuery("");
                  setActor("ALL");
                }}
                className="btn btn-ghost btn-sm"
              >
                Clear filters
              </button>
            ) : undefined
          }
        />
      ) : (
        <ol className="relative divide-y divide-white/[0.05]">
          {visible.map((l) => {
            const vis = auditVisual(l.action);
            const chips = metaSummary(l.meta);
            return (
              <li key={l.id} className="flex items-start gap-3.5 px-4 py-3.5 sm:px-5">
                <span className={cn("mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border", vis.tone)}>
                  <vis.icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="text-[13px] font-medium text-slate-100">{l.action}</p>
                    {l.entityType ? (
                      <span className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{l.entityType}</span>
                    ) : null}
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-slate-500">
                    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold", actorTone(l.actorType))}>
                      {l.actorType === "STUDENT" ? <GraduationCap className="h-3 w-3" /> : l.actorType === "ADMIN" ? <ShieldCheck className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
                      {l.actorName}
                    </span>
                    <span className="inline-flex items-center gap-1" title={formatDateTime(l.createdAt)}>
                      <Clock className="h-3 w-3" /> {timeAgo(l.createdAt)}
                    </span>
                    <span className="hidden text-slate-600 sm:inline">·</span>
                    <span className="hidden sm:inline">{formatDateTime(l.createdAt)}</span>
                  </p>
                  {chips.length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {chips.map((c) => (
                        <span key={c} className="max-w-full truncate rounded-lg border border-white/[0.06] bg-white/[0.025] px-2 py-0.5 text-[11px] text-slate-400">
                          {c}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {filtered.length > limit ? (
        <div className="flex items-center justify-center gap-3 border-t border-white/[0.06] px-4 py-4">
          <button onClick={() => setLimit((n) => n + 25)} className="btn btn-ghost btn-sm">
            Show 25 more
          </button>
          <span className="text-[11.5px] text-slate-500">
            Showing {visible.length} of {filtered.length}
          </span>
        </div>
      ) : null}
      {filtered.length > 0 && filtered.length <= limit ? (
        <div className="border-t border-white/[0.06] px-4 py-3 text-center text-[11.5px] text-slate-500">
          Showing all {filtered.length} recorded event{filtered.length === 1 ? "" : "s"} in this view
        </div>
      ) : null}
    </div>
  );
}

/* ================================== Main ================================= */

export function SettingsClient({
  admin: initialAdmin,
  initialYears,
  logs,
  counts,
}: {
  admin: AdminProfile;
  initialYears: YearRow[];
  logs: AuditRow[];
  counts: { students: number; forms: number; responses: number };
}) {
  const [tab, setTab] = useState<Tab>("profile");
  const [admin, setAdmin] = useState(initialAdmin);

  const TABS: { key: Tab; label: string; desc: string; icon: typeof UserRound; badge?: string }[] = [
    { key: "profile", label: "Profile", desc: "Your name and sign-in email", icon: UserRound },
    { key: "security", label: "Security", desc: "Password and session safety", icon: ShieldCheck },
    { key: "years", label: "Academic years", desc: "Sessions and active year", icon: CalendarRange, badge: String(initialYears.length) },
    { key: "activity", label: "Activity log", desc: "Audit trail of every action", icon: History, badge: String(logs.length) },
  ];

  return (
    <div>
      <AdminPageHeader
        eyebrow="Workspace"
        icon={ShieldCheck}
        title="Settings"
        description="Manage your admin profile, secure your account, maintain academic years for courses and batches, and review a complete audit trail of activity across the platform."
      />

      <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Side nav */}
        <aside className="space-y-4">
          <div className="glass rounded-3xl p-2">
            <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Settings sections">
              {TABS.map((t) => {
                const active = tab === t.key;
                return (
                  <button
                    key={t.key}
                    onClick={() => setTab(t.key)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex shrink-0 items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-all duration-200 lg:w-full",
                      active ? "bg-gradient-to-r from-violet-500/20 to-indigo-500/10 text-white" : "text-slate-400 hover:bg-white/[0.04] hover:text-white",
                    )}
                  >
                    {active ? <motion.span layoutId="settings-tab" className="absolute left-0 top-1/2 hidden h-7 w-[3px] -translate-y-1/2 rounded-full bg-gradient-to-b from-violet-400 to-cyan-400 lg:block" /> : null}
                    <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl border transition", active ? "border-violet-300/35 bg-violet-500/15 text-violet-100" : "border-white/[0.07] bg-white/[0.03] text-slate-400 group-hover:text-slate-200")}>
                      <t.icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-[13px] font-semibold">
                        {t.label}
                        {t.badge ? (
                          <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular", active ? "bg-violet-500/30 text-violet-100" : "bg-white/[0.06] text-slate-400")}>
                            {t.badge}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 hidden text-[11px] text-slate-500 lg:block">{t.desc}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="hidden rounded-3xl border border-white/[0.07] bg-white/[0.02] p-4 lg:block">
            <p className="flex items-center gap-2 text-[12px] font-semibold text-slate-200">
              <Sparkles className="h-4 w-4 text-violet-300" /> Workspace at a glance
            </p>
            <dl className="mt-3 space-y-2.5 text-[12px]">
              {[
                { label: "Students", value: counts.students, icon: Users },
                { label: "Feedback forms", value: counts.forms, icon: Rocket },
                { label: "Responses stored", value: counts.responses, icon: Star },
              ].map((c) => (
                <div key={c.label} className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-2 text-slate-500"><c.icon className="h-3.5 w-3.5" /> {c.label}</dt>
                  <dd className="font-display text-[13.5px] font-bold text-white tabular">{c.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 border-t border-white/[0.06] pt-3 text-[11px] leading-relaxed text-slate-500">
              Backed by PostgreSQL. Every module reads and writes live data — nothing here is mocked.
            </p>
          </div>
        </aside>

        {/* Panel */}
        <div className="min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.section
              key={tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              {tab === "profile" ? <ProfilePanel admin={admin} onUpdated={setAdmin} /> : null}
              {tab === "security" ? <SecurityPanel /> : null}
              {tab === "years" ? <YearsPanel initialYears={initialYears} /> : null}
              {tab === "activity" ? <ActivityPanel logs={logs} /> : null}
            </motion.section>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
