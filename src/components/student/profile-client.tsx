"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AtSign, BookOpen, CalendarDays, CheckCircle2, Eye, EyeOff, GraduationCap, Hash, KeyRound, Lock, Save, ShieldCheck, UserRound, X } from "lucide-react";
import { Avatar } from "@/components/ui/misc";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/client";
import { cn, formatDate, formatDateTime } from "@/lib/utils";

export type ProfileStudent = {
  name: string;
  email: string;
  phone: string | null;
  rollNumber: string;
  course: string | null;
  batch: string | null;
  createdAt: string;
  lastLoginAt: string | null;
};

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className="input-base !pr-11"
          maxLength={100}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-white"
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

function strengthOf(pw: string) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return score;
}

export function ProfileClient({ student }: { student: ProfileStudent }) {
  const router = useRouter();
  const toast = useToast();

  const [name, setName] = useState(student.name);
  const [phone, setPhone] = useState(student.phone ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  const dirty = name.trim() !== student.name || (phone.trim() || "") !== (student.phone ?? "");
  const strength = useMemo(() => strengthOf(next), [next]);
  const strengthLabel = ["Too weak", "Weak", "Fair", "Good", "Strong"][strength];
  const strengthColor = ["bg-slate-600", "bg-rose-400", "bg-amber-400", "bg-sky-400", "bg-emerald-400"][strength];

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    if (name.trim().length < 2) {
      setProfileError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (phone.trim() && !/^[+0-9()\-\s]{6,24}$/.test(phone.trim())) {
      setProfileError("Enter a valid phone number (6-24 digits, may include +, spaces or dashes).");
      return;
    }
    setSavingProfile(true);
    try {
      await api("/api/student/profile", { method: "PATCH", body: { name: name.trim(), phone: phone.trim() || null } });
      toast.success("Profile updated", "Your details have been saved.");
      router.refresh();
    } catch (err) {
      const msg = (err as Error).message || "Could not update your profile.";
      setProfileError(msg);
      toast.error("Could not update profile", msg);
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (!current) return setPwError("Enter your current password.");
    if (next.length < 8) return setPwError("Your new password must be at least 8 characters long.");
    if (next === current) return setPwError("Your new password must be different from the current one.");
    if (next !== confirm) return setPwError("The new password and confirmation do not match.");
    setSavingPw(true);
    try {
      await api("/api/student/password", { method: "POST", body: { currentPassword: current, newPassword: next } });
      toast.success("Password changed", "Use your new password the next time you sign in.");
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      const msg = (err as Error).message || "Could not change your password.";
      setPwError(msg);
      toast.error("Could not change password", msg);
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      {/* Identity card */}
      <aside className="glass-strong gradient-ring relative h-fit overflow-hidden rounded-3xl p-6">
        <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-violet-500/25 blur-3xl" />
        <div className="relative flex flex-col items-center text-center">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-gradient-to-br from-violet-500 to-cyan-400 blur-lg opacity-50" />
            <Avatar name={student.name} size="lg" className="relative h-20 w-20 text-xl" />
          </div>
          <h3 className="mt-4 font-display text-xl font-semibold tracking-tight text-white">{student.name}</h3>
          <p className="mt-1 break-all text-[12.5px] text-slate-400">{student.email}</p>
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-200">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
            </span>
            Active student account
          </span>
        </div>

        <dl className="relative mt-6 space-y-3 border-t border-white/[0.07] pt-5 text-[12.5px]">
          {[
            { icon: Hash, label: "Roll number", value: student.rollNumber },
            { icon: BookOpen, label: "Course", value: student.course ?? "Not assigned" },
            { icon: GraduationCap, label: "Batch", value: student.batch ?? "Not assigned" },
            { icon: CalendarDays, label: "Joined", value: formatDate(student.createdAt) },
            { icon: ShieldCheck, label: "Last sign-in", value: student.lastLoginAt ? formatDateTime(student.lastLoginAt) : "This session" },
          ].map((row) => (
            <div key={row.label} className="flex items-start justify-between gap-3">
              <dt className="flex items-center gap-2 text-slate-500">
                <row.icon className="h-3.5 w-3.5" /> {row.label}
              </dt>
              <dd className="max-w-[60%] break-words text-right font-medium text-slate-200">{row.value}</dd>
            </div>
          ))}
        </dl>

        <div className="relative mt-5 flex items-start gap-2.5 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-3 text-[11.5px] leading-relaxed text-slate-500">
          <AtSign className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300" />
          Your email address and roll number are managed by the administration. Contact them if either needs to change.
        </div>
      </aside>

      {/* Forms */}
      <div className="space-y-5">
        <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="glass overflow-hidden rounded-3xl">
          <div className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-4 sm:px-6">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-violet-300/20 bg-violet-500/15 text-violet-200">
              <UserRound className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 className="font-display text-[15.5px] font-semibold text-white">Profile details</h3>
              <p className="text-[12px] text-slate-500">Keep your contact information up to date.</p>
            </div>
          </div>
          <form onSubmit={saveProfile} className="space-y-4 px-5 py-5 sm:px-6" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pf-name" className="label">Full name</label>
                <input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} className="input-base" maxLength={120} autoComplete="name" placeholder="Your full name" />
              </div>
              <div>
                <label htmlFor="pf-phone" className="label">Phone <span className="text-slate-600">(optional)</span></label>
                <input id="pf-phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="input-base" maxLength={24} autoComplete="tel" placeholder="+91 98765 43210" inputMode="tel" />
              </div>
            </div>
            <div>
              <label htmlFor="pf-email" className="label">College email</label>
              <input id="pf-email" value={student.email} readOnly disabled className="input-base cursor-not-allowed opacity-60" />
            </div>

            {profileError ? (
              <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                <X className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {profileError}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
              <p className="text-[11.5px] text-slate-500">{dirty ? "You have unsaved changes." : "Everything is saved."}</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setName(student.name);
                    setPhone(student.phone ?? "");
                    setProfileError(null);
                  }}
                  disabled={!dirty || savingProfile}
                  className="btn btn-ghost btn-sm disabled:opacity-40"
                >
                  Reset
                </button>
                <button type="submit" disabled={!dirty || savingProfile} className="btn btn-primary btn-sm disabled:opacity-40">
                  {savingProfile ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Save className="h-3.5 w-3.5" />}
                  {savingProfile ? "Saving..." : "Save changes"}
                </button>
              </div>
            </div>
          </form>
        </motion.section>

        <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.08 }} className="glass overflow-hidden rounded-3xl">
          <div className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-4 sm:px-6">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-amber-300/20 bg-amber-500/15 text-amber-200">
              <KeyRound className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 className="font-display text-[15.5px] font-semibold text-white">Password &amp; security</h3>
              <p className="text-[12px] text-slate-500">Use at least 8 characters with a mix of letters, numbers and symbols.</p>
            </div>
          </div>
          <form onSubmit={savePassword} className="space-y-4 px-5 py-5 sm:px-6" noValidate>
            <PasswordField id="pw-current" label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" placeholder="Enter your current password" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <PasswordField id="pw-new" label="New password" value={next} onChange={setNext} autoComplete="new-password" placeholder="At least 8 characters" />
                {next ? (
                  <div className="mt-2">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[0, 1, 2, 3].map((i) => (
                        <span key={i} className={cn("h-1 rounded-full transition-colors", i < strength ? strengthColor : "bg-white/[0.08]")} />
                      ))}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Strength: <span className="font-medium text-slate-300">{strengthLabel}</span>
                    </p>
                  </div>
                ) : null}
              </div>
              <PasswordField id="pw-confirm" label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" placeholder="Re-enter new password" />
            </div>

            {confirm && next !== confirm ? (
              <p className="flex items-center gap-1.5 text-[11.5px] text-amber-300">
                <X className="h-3.5 w-3.5" /> Passwords do not match yet.
              </p>
            ) : confirm && next && next === confirm && next.length >= 8 ? (
              <p className="flex items-center gap-1.5 text-[11.5px] text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> Passwords match.
              </p>
            ) : null}

            {pwError ? (
              <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                <X className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {pwError}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
              <p className="flex items-center gap-1.5 text-[11.5px] text-slate-500">
                <Lock className="h-3.5 w-3.5" /> You stay signed in on this device after changing your password.
              </p>
              <button type="submit" disabled={savingPw || !current || !next || !confirm} className="btn btn-primary btn-sm disabled:opacity-40">
                {savingPw ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                {savingPw ? "Updating..." : "Update password"}
              </button>
            </div>
          </form>
        </motion.section>
      </div>
    </div>
  );
}
