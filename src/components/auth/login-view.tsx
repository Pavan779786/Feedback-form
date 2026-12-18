"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  Eye,
  EyeOff,
  FileDown,
  GraduationCap,
  KeyRound,
  ListTree,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Wand2,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { Particles } from "@/components/landing/particles";
import { Magnetic } from "@/components/ui/effects";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";

const DEMO = {
  admin: { email: "admin@pavanpolaka.com", password: "Admin@123" },
  student: { email: "student@pavanpolaka.com", password: "Student@123" },
};

const COPY = {
  admin: {
    badge: "Administrator access",
    title: "The command centre for every voice on your campus.",
    description:
      "Sign in to design feedback forms, manage students, courses and batches, and watch participation and ratings update live.",
    bullets: [
      { icon: BarChart3, text: "Live KPIs, trends and sentiment from PostgreSQL" },
      { icon: ListTree, text: "Drag-and-drop builder with conditional logic" },
      { icon: FileDown, text: "Board-ready PDF, Excel and CSV reports" },
    ],
    heading: "Admin sign in",
    sub: "Welcome back. Enter your administrator credentials to open the workspace.",
    switchText: "Looking for the student portal?",
    switchLabel: "Student sign in",
    switchHref: "/login",
  },
  student: {
    badge: "Student portal",
    title: "Your voice. Your campus. Your future.",
    description:
      "Sign in to see what feedback is pending, what is coming up and everything you have already shared with your institution.",
    bullets: [
      { icon: Sparkles, text: "One-question-at-a-time feedback that respects your time" },
      { icon: Check, text: "Autosave after every answer — resume on any device" },
      { icon: Star, text: "Track pending, upcoming and completed forms" },
    ],
    heading: "Student sign in",
    sub: "Use your institute email address and password to continue.",
    switchText: "Are you an administrator?",
    switchLabel: "Admin console",
    switchHref: "/admin/login",
  },
} as const;

export function LoginView({ role, next }: { role: "admin" | "student"; next?: string | null }) {
  const copy = COPY[role];
  const demo = DEMO[role];
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const safeNext = (() => {
    if (!next) return null;
    if (role === "admin" && next.startsWith("/admin") && !next.startsWith("/admin/login")) return next;
    if (role === "student" && next.startsWith("/student") && !next.startsWith("/login")) return next;
    return null;
  })();

  const fillDemo = () => {
    setEmail(demo.email);
    setPassword(demo.password);
    setError(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.");
      return;
    }
    setLoading(true);
    try {
      await api(`/api/auth/${role}/login`, { method: "POST", body: { email: email.trim(), password } });
      toast.success(role === "admin" ? "Welcome back, Administrator" : "Welcome back!", "Signing you in…");
      router.replace(safeNext ?? (role === "admin" ? "/admin" : "/student"));
      router.refresh();
    } catch (err) {
      const msg = (err as Error).message || "Sign in failed. Please try again.";
      setError(msg);
      toast.error("Sign in failed", msg);
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#04050d]">
      {/* ambient background */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="orb left-[-12%] top-[-10%] h-[520px] w-[520px] bg-violet-600/25 animate-aurora" />
        <div className="orb bottom-[-15%] right-[-8%] h-[460px] w-[460px] bg-sky-500/15 animate-aurora-slow" />
        <div className="bg-grid mask-fade-radial absolute inset-0 opacity-50" />
      </div>

      <div className="relative mx-auto grid min-h-screen max-w-[1400px] lg:grid-cols-[1.05fr_0.95fr]">
        {/* showcase panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14">
          <Particles className="opacity-70" density={46} />
          <div className="relative z-10 flex items-center justify-between">
            <Brand size="lg" />
            <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-white">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to website
            </Link>
          </div>

          <div className="relative z-10 my-10 max-w-xl">
            <motion.span
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]",
                role === "admin"
                  ? "border-violet-400/25 bg-violet-500/10 text-violet-200"
                  : "border-cyan-400/25 bg-cyan-500/10 text-cyan-200",
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", role === "admin" ? "bg-violet-300" : "bg-cyan-300")} />
              {copy.badge}
            </motion.span>
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="text-balance mt-5 font-display text-[2.6rem] font-semibold leading-[1.08] tracking-[-0.03em] text-white xl:text-[3.1rem]"
            >
              {copy.title.split(" ").map((w, i) =>
                [0, 1].includes(i) && role === "admin" ? (
                  <span key={i} className="text-gradient">{w} </span>
                ) : role === "student" && [0, 1, 2].includes(i) ? (
                  <span key={i} className="text-gradient">{w} </span>
                ) : (
                  <span key={i}>{w} </span>
                ),
              )}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.18 }}
              className="mt-5 max-w-lg text-[15px] leading-relaxed text-slate-400"
            >
              {copy.description}
            </motion.p>

            <ul className="mt-8 space-y-3.5">
              {copy.bullets.map((b, i) => (
                <motion.li
                  key={b.text}
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.28 + i * 0.09, duration: 0.5 }}
                  className="flex items-center gap-3 text-sm text-slate-300"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-violet-200">
                    <b.icon className="h-4 w-4" />
                  </span>
                  {b.text}
                </motion.li>
              ))}
            </ul>

            {/* floating preview card */}
            <motion.div
              initial={{ opacity: 0, y: 30, rotate: -1.5 }}
              animate={{ opacity: 1, y: 0, rotate: -1.5 }}
              transition={{ delay: 0.45, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              className="glass-strong gradient-ring relative mt-10 max-w-md rounded-3xl p-5"
            >
              {role === "admin" ? (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Live overview</p>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Connected
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-3">
                    {[
                      { label: "Students", value: "72", icon: Users, tint: "text-violet-300" },
                      { label: "Avg rating", value: "4.6", icon: Star, tint: "text-amber-300" },
                      { label: "Responses", value: "225+", icon: BarChart3, tint: "text-cyan-300" },
                    ].map((s) => (
                      <div key={s.label} className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3">
                        <s.icon className={cn("h-4 w-4", s.tint)} />
                        <p className="mt-2 font-display text-xl font-bold text-white">{s.value}</p>
                        <p className="text-[10px] font-medium text-slate-500">{s.label}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex h-14 items-end gap-1.5">
                    {[36, 48, 42, 60, 54, 72, 66, 84, 78, 92, 70, 96].map((h, i) => (
                      <div
                        key={i}
                        style={{ height: `${h}%` }}
                        className={cn("flex-1 rounded-t", i === 11 ? "bg-gradient-to-t from-violet-500 to-cyan-300" : "bg-gradient-to-t from-violet-500/20 to-indigo-400/50")}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Your feedback</p>
                    <span className="chip border-amber-400/20 bg-amber-500/10 text-[10px] text-amber-200">2 pending</span>
                  </div>
                  <div className="mt-3.5 space-y-2.5">
                    {[
                      { t: "Semester 1 Mid-Term Teaching Feedback", m: "5 min · Deadline in 5 days", g: "from-violet-500 to-indigo-500" },
                      { t: "Faculty & Course Experience Survey 2026", m: "6 min · Deadline in 10 days", g: "from-sky-500 to-cyan-400" },
                    ].map((f) => (
                      <div key={f.t} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3">
                        <span className={cn("h-9 w-1.5 rounded-full bg-gradient-to-b", f.g)} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12.5px] font-semibold text-white">{f.t}</p>
                          <p className="mt-0.5 text-[10.5px] text-slate-500">{f.m}</p>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-slate-500" />
                      </div>
                    ))}
                  </div>
                </>
              )}
            </motion.div>
          </div>

          <div className="relative z-10 flex items-center gap-4 text-[11px] text-slate-600">
            <span>© {new Date().getFullYear()} PAVAN POLAKA</span>
            <span className="h-1 w-1 rounded-full bg-slate-700" />
            <span>Student Feedback Management System</span>
          </div>
        </div>

        {/* form panel */}
        <div className="relative flex flex-col justify-center px-5 py-10 sm:px-10 lg:border-l lg:border-white/[0.06] lg:bg-[#050713]/55 lg:px-12 lg:backdrop-blur-xl xl:px-20">
          <div className="mx-auto w-full max-w-[430px]">
            <div className="mb-10 flex items-center justify-between lg:hidden">
              <Brand />
              <Link href="/" className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-400" aria-label="Back to website">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </div>

            <motion.div initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
              <div className="mb-7">
                <span
                  className={cn(
                    "mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em]",
                    role === "admin" ? "border-violet-400/25 bg-violet-500/10 text-violet-200" : "border-cyan-400/25 bg-cyan-500/10 text-cyan-200",
                  )}
                >
                  {role === "admin" ? <ShieldCheck className="h-3.5 w-3.5" /> : <GraduationCap className="h-3.5 w-3.5" />}
                  {role === "admin" ? "Administrator" : "Student"}
                </span>
                <h2 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-[34px]">{copy.heading}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{copy.sub}</p>
              </div>

              <div className="glass-strong gradient-ring rounded-3xl p-6 sm:p-7">
                <form onSubmit={submit} className="space-y-4" noValidate>
                  <div>
                    <label htmlFor="login-email" className="label">Email address</label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        id="login-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={role === "admin" ? "admin@pavanpolaka.com" : "you@student.pavanpolaka.com"}
                        className="input-base pl-10"
                        disabled={loading}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="login-password" className="label">Password</label>
                      <span className="text-[11px] text-slate-500">Case-sensitive</span>
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        id="login-password"
                        name="password"
                        type={show ? "text" : "password"}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="input-base px-10"
                        disabled={loading}
                      />
                      <button
                        type="button"
                        onClick={() => setShow((v) => !v)}
                        className="absolute right-2.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-500 transition hover:bg-white/[0.06] hover:text-slate-200"
                        aria-label={show ? "Hide password" : "Show password"}
                        tabIndex={-1}
                      >
                        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <AnimatePresence>
                    {error ? (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-rose-200">
                          <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-rose-400/25 text-[10px] font-bold">!</span>
                          {error}
                        </p>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>

                  <Magnetic strength={0.1} className="w-full !flex">
                    <button type="submit" disabled={loading} className="btn btn-primary mt-1 w-full py-3.5 text-[15px]">
                      {loading ? (
                        <>
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Signing in…
                        </>
                      ) : (
                        <>
                          Sign in <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </Magnetic>
                </form>

                <div className="mt-6 rounded-2xl border border-dashed border-white/12 bg-white/[0.025] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <KeyRound className="h-3.5 w-3.5 text-violet-300" /> Demo credentials
                    </p>
                    <button
                      type="button"
                      onClick={fillDemo}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/25 bg-violet-500/10 px-2.5 py-1 text-[11px] font-semibold text-violet-200 transition hover:bg-violet-500/20"
                    >
                      <Wand2 className="h-3 w-3" /> Auto-fill
                    </button>
                  </div>
                  <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12px]">
                    <dt className="text-slate-500">Email</dt>
                    <dd className="font-mono text-slate-200">{demo.email}</dd>
                    <dt className="text-slate-500">Password</dt>
                    <dd className="font-mono text-slate-200">{demo.password}</dd>
                  </dl>
                </div>
              </div>

              <div className="mt-6 flex flex-col items-center gap-3 text-center text-[13px]">
                <p className="text-slate-500">
                  {copy.switchText}{" "}
                  <Link href={copy.switchHref} className="font-semibold text-violet-300 transition hover:text-violet-200">
                    {copy.switchLabel} <ArrowRight className="inline h-3 w-3" />
                  </Link>
                </p>
                <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-slate-500 transition hover:text-slate-300 lg:hidden">
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to website
                </Link>
              </div>

              <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-600">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400/70" /> Protected by encrypted httpOnly sessions and login throttling
              </p>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
