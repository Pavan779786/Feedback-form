"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  Gauge,
  GraduationCap,
  Layers,
  LineChart,
  ListTree,
  Lock,
  Mail,
  Menu,
  MessageSquareText,
  MousePointerClick,
  PartyPopper,
  Quote,
  Rocket,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Users,
  X,
  Zap,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { Particles } from "@/components/landing/particles";
import { AnimatedCounter, Magnetic, Reveal, Stagger, StaggerItem, TextReveal, TiltCard } from "@/components/ui/effects";
import { SectionHeading } from "@/components/ui/misc";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";

export type LandingStats = {
  students: number;
  forms: number;
  responses: number;
  courses: string[];
};

const NAV_LINKS = [
  { label: "Platform", href: "#platform" },
  { label: "Experience", href: "#students" },
  { label: "Analytics", href: "#analytics" },
  { label: "How it works", href: "#how" },
  { label: "Why us", href: "#why" },
  { label: "FAQ", href: "#faq" },
  { label: "Contact", href: "#contact" },
];

/* ================================== Navbar ================================= */

function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-500",
        scrolled ? "border-b border-white/[0.06] bg-[#04050d]/78 backdrop-blur-xl" : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-[70px] max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Brand />

        <nav className="hidden items-center gap-0.5 rounded-full border border-white/[0.07] bg-white/[0.025] p-1 backdrop-blur-md xl:flex">
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link href="/login" className="btn btn-ghost btn-sm px-4">
            <GraduationCap className="h-4 w-4 text-violet-300" />
            Student sign in
          </Link>
          <Magnetic strength={0.18}>
            <Link href="/admin" className="btn btn-primary btn-sm px-4">
              Admin console
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Magnetic>
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-200 md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="h-[18px] w-[18px]" /> : <Menu className="h-[18px] w-[18px]" />}
        </button>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="overflow-hidden border-t border-white/[0.06] bg-[#050714]/96 backdrop-blur-2xl md:hidden"
          >
            <div className="mx-auto max-w-7xl px-5 py-5">
              <div className="grid grid-cols-2 gap-1.5">
                {NAV_LINKS.map((l, i) => (
                  <motion.a
                    key={l.href}
                    href={l.href}
                    onClick={() => setOpen(false)}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.03 * i }}
                    className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/[0.05] hover:text-white"
                  >
                    {l.label}
                  </motion.a>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-1 gap-2 border-t border-white/[0.06] pt-4 min-[420px]:grid-cols-2">
                <Link href="/login" onClick={() => setOpen(false)} className="btn btn-ghost">
                  <GraduationCap className="h-4 w-4 text-violet-300" /> Student sign in
                </Link>
                <Link href="/admin" onClick={() => setOpen(false)} className="btn btn-primary">
                  Admin console <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}

/* ================================ Hero preview ============================= */

const MOCK_BARS = [38, 52, 44, 68, 58, 80, 64, 92, 74, 88, 70, 96];
const MOCK_NAV = [
  { icon: BarChart3, label: "Overview", active: true },
  { icon: FileText, label: "Feedback" },
  { icon: ListTree, label: "Builder" },
  { icon: Users, label: "Students" },
  { icon: MessageSquareText, label: "Responses" },
  { icon: LineChart, label: "Analytics" },
  { icon: FileDown, label: "Reports" },
];

function HeroPreview({ stats }: { stats: LandingStats }) {
  const reduce = useReducedMotion();
  return (
    <div className="relative mx-auto mt-16 max-w-6xl px-1 sm:mt-20 sm:px-4">
      <div aria-hidden className="absolute -inset-x-8 -top-16 bottom-0 -z-10">
        <div className="absolute left-1/2 top-1/2 h-[420px] w-[92%] -translate-x-1/2 -translate-y-1/2 rounded-[48px] bg-gradient-to-r from-violet-600/30 via-indigo-500/20 to-cyan-400/25 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 70, rotateX: 14, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
        transition={{ duration: 1.1, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformPerspective: 1400 }}
        className="relative"
      >
        <div className="glass-strong gradient-ring relative overflow-hidden rounded-[26px] p-2 shadow-[0_60px_140px_-40px_rgba(76,29,149,0.65)]">
          {/* window chrome */}
          <div className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
            <div className="flex gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
            </div>
            <div className="mx-auto flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-1 text-[10px] text-slate-500 sm:text-[11px]">
              <Lock className="h-3 w-3 text-emerald-400/80" />
              pavanpolaka.feedback <span className="text-slate-600">/</span> <span className="text-slate-300">admin</span>
            </div>
            <div className="hidden items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300/90 sm:flex">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              Live
            </div>
          </div>

          {/* app body */}
          <div className="relative grid overflow-hidden rounded-[20px] border border-white/[0.06] bg-[#050815]/90 md:grid-cols-[190px_1fr]">
            {/* sidebar */}
            <aside className="hidden flex-col border-r border-white/[0.06] bg-white/[0.015] p-3 md:flex">
              <div className="mb-4 flex items-center gap-2 px-2 pt-1">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-500 shadow-lg shadow-violet-500/30">
                  <Sparkles className="h-3.5 w-3.5 text-white" />
                </span>
                <div className="leading-none">
                  <p className="font-display text-[11px] font-bold tracking-[0.12em] text-white">PAVAN POLAKA</p>
                  <p className="mt-1 text-[8px] uppercase tracking-[0.2em] text-slate-600">Feedback OS</p>
                </div>
              </div>
              <div className="space-y-0.5">
                {MOCK_NAV.map((n) => (
                  <div
                    key={n.label}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[11px] font-medium",
                      n.active
                        ? "border border-white/10 bg-gradient-to-r from-violet-500/25 to-transparent text-white"
                        : "text-slate-500",
                    )}
                  >
                    <n.icon className={cn("h-3.5 w-3.5", n.active && "text-violet-300")} />
                    {n.label}
                  </div>
                ))}
              </div>
              <div className="mt-auto rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5">
                <p className="text-[9px] font-semibold uppercase tracking-wider text-emerald-300">● PostgreSQL</p>
                <p className="mt-1 text-[9px] leading-relaxed text-slate-600">Every metric computed live from real responses.</p>
              </div>
            </aside>

            {/* main panel */}
            <div className="relative p-3.5 sm:p-5">
              <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-violet-600/20 blur-3xl" />
              <div className="relative mb-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-300/80">Overview</p>
                  <p className="mt-1 font-display text-base font-semibold text-white sm:text-lg">Good morning, Admin</p>
                </div>
                <div className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[10px] text-slate-400 sm:flex">
                  <Clock className="h-3 w-3" /> Last 30 days <ChevronDown className="h-3 w-3" />
                </div>
              </div>

              <div className="relative grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                {[
                  { label: "Total Students", value: stats.students, icon: Users, tint: "text-violet-300", bg: "from-violet-500/20", trend: "Active learners" },
                  { label: "Active Forms", value: stats.forms, icon: FileText, tint: "text-sky-300", bg: "from-sky-500/20", trend: "Published & open" },
                  { label: "Total Responses", value: stats.responses, icon: MessageSquareText, tint: "text-cyan-300", bg: "from-cyan-500/20", trend: "Collected live" },
                  { label: "Avg Rating", value: 4.6, icon: Star, tint: "text-amber-300", bg: "from-amber-500/20", trend: "out of 5.0", decimals: 1 },
                ].map((k) => (
                  <div key={k.label} className="rounded-xl border border-white/[0.07] bg-white/[0.028] p-2.5 sm:p-3">
                    <div className="flex items-center justify-between">
                      <span className={cn("grid h-6 w-6 place-items-center rounded-lg bg-gradient-to-br to-transparent", k.bg, k.tint)}>
                        <k.icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="hidden text-[9px] text-slate-600 sm:block">{k.trend}</span>
                    </div>
                    <p className="mt-2 font-display text-lg font-bold text-white sm:text-xl">
                      <AnimatedCounter value={k.value} decimals={k.decimals ?? 0} duration={2.2} />
                    </p>
                    <p className="mt-0.5 text-[10px] font-medium text-slate-500">{k.label}</p>
                  </div>
                ))}
              </div>

              <div className="relative mt-2.5 grid gap-2.5 lg:grid-cols-[1.55fr_1fr]">
                {/* chart */}
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.028] p-3.5">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-200">Submission trend</p>
                      <p className="mt-0.5 text-[10px] text-slate-500">Responses per day</p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      <TrendingUp className="h-3 w-3" /> Healthy
                    </span>
                  </div>
                  <div className="flex h-[132px] items-end gap-1.5 sm:gap-2">
                    {MOCK_BARS.map((h, i) => (
                      <motion.div
                        key={i}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: `${h}%`, opacity: 1 }}
                        transition={{ delay: 0.65 + i * 0.055, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                        className={cn(
                          "relative flex-1 rounded-t-md",
                          i === MOCK_BARS.length - 1
                            ? "bg-gradient-to-t from-violet-600 via-indigo-400 to-cyan-300 shadow-[0_0_24px_rgba(139,92,246,0.55)]"
                            : "bg-gradient-to-t from-violet-500/15 via-violet-500/35 to-indigo-400/60",
                        )}
                      />
                    ))}
                  </div>
                  <div className="mt-2 flex justify-between text-[9px] text-slate-600">
                    <span>Week 1</span>
                    <span>Week 2</span>
                    <span>Week 3</span>
                    <span>Week 4</span>
                  </div>
                </div>

                {/* right column */}
                <div className="flex flex-col gap-2.5">
                  <div className="rounded-xl border border-white/[0.07] bg-white/[0.028] p-3.5">
                    <p className="text-xs font-semibold text-slate-200">Rating distribution</p>
                    <div className="mt-3 space-y-2">
                      {[
                        { s: 5, w: 82, c: "from-violet-400 to-indigo-400" },
                        { s: 4, w: 60, c: "from-sky-400 to-cyan-300" },
                        { s: 3, w: 34, c: "from-cyan-400 to-emerald-300" },
                        { s: 2, w: 16, c: "from-amber-400 to-orange-300" },
                        { s: 1, w: 8, c: "from-rose-400 to-pink-400" },
                      ].map((r, i) => (
                        <div key={r.s} className="flex items-center gap-2">
                          <span className="flex w-7 items-center gap-0.5 text-[10px] font-semibold text-slate-400">
                            {r.s}
                            <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
                          </span>
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${r.w}%` }}
                              transition={{ delay: 0.8 + i * 0.09, duration: 0.9, ease: "easeOut" }}
                              className={cn("h-full rounded-full bg-gradient-to-r", r.c)}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.028] p-3">
                    <div
                      className="relative h-12 w-12 shrink-0 rounded-full"
                      style={{ background: "conic-gradient(#a78bfa 0 62%, #22d3ee 62% 84%, rgba(255,255,255,0.08) 84% 100%)" }}
                    >
                      <div className="absolute inset-[5px] grid place-items-center rounded-full bg-[#080b1a] text-[9px] font-bold text-white">84%</div>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-semibold text-slate-200">Positive sentiment</p>
                      <p className="mt-0.5 truncate text-[10px] text-slate-500">Students rating 4★ and above</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* floating cards */}
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.95, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="absolute -right-3 -top-7 hidden sm:block lg:-right-10 lg:top-16"
        >
          <div className={cn("glass-strong flex items-center gap-3 rounded-2xl px-3.5 py-3", !reduce && "animate-float")}>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-amber-400/30 to-orange-500/10 text-amber-300">
              <Star className="h-4 w-4 fill-amber-300" />
            </span>
            <div>
              <p className="font-display text-lg font-bold leading-none text-white">4.6<span className="text-xs font-medium text-slate-500"> / 5</span></p>
              <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-slate-500">Average rating</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 1.1, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="absolute -bottom-8 -left-3 hidden sm:block lg:-left-12 lg:bottom-16"
        >
          <div className={cn("glass-strong w-[210px] rounded-2xl px-4 py-3.5", !reduce && "animate-float-slow")}>
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Participation rate</p>
              <TrendingUp className="h-3.5 w-3.5 text-emerald-300" />
            </div>
            <p className="mt-1.5 font-display text-2xl font-bold text-white">
              <AnimatedCounter value={82} suffix="%" duration={2} />
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
              <motion.div initial={{ width: 0 }} animate={{ width: "82%" }} transition={{ delay: 1.4, duration: 1.3, ease: "easeOut" }} className="h-full rounded-full bg-gradient-to-r from-violet-400 to-cyan-300" />
            </div>
            <p className="mt-1.5 text-[10px] text-slate-500">of invited students responded</p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 20, scale: 0.9 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={{ delay: 1.25, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="absolute -bottom-6 right-2 hidden lg:block xl:-right-6"
        >
          <div className={cn("glass-strong flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5", !reduce && "animate-float")}>
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-400 opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-violet-400" />
            </span>
            <p className="text-xs font-medium text-slate-200">New feedback submitted</p>
            <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-400">just now</span>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

/* =================================== Hero ================================== */

function Hero({ stats }: { stats: LandingStats }) {
  return (
    <section className="relative overflow-hidden pb-24 pt-32 sm:pt-40">
      {/* backdrop */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="orb left-[-12%] top-[-8%] h-[520px] w-[520px] bg-violet-600/30 animate-aurora" />
        <div className="orb right-[-10%] top-[6%] h-[460px] w-[460px] bg-sky-500/20 animate-aurora-slow" />
        <div className="orb bottom-[10%] left-[30%] h-[420px] w-[420px] bg-fuchsia-600/15 animate-aurora" />
        <div className="bg-grid mask-fade-radial absolute inset-0 opacity-70" />
        <div className="absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(124,58,237,0.22),transparent_70%)]" />
      </div>
      <Particles className="-z-10 opacity-80" density={70} />

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.035] py-1 pl-1 pr-3.5 text-xs text-slate-300 backdrop-blur-md"
          >
            <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-lg shadow-violet-500/30">
              <Sparkles className="h-3 w-3" /> New
            </span>
            Student Feedback OS
            <span className="hidden text-slate-600 sm:inline">·</span>
            <span className="hidden text-slate-400 sm:inline">Collect. Understand. Improve.</span>
          </motion.div>

          <TextReveal
            as="h1"
            text="Transform Student Feedback Into Meaningful Growth."
            highlight={["Feedback", "Meaningful", "Growth"]}
            delay={0.1}
            className="text-balance font-display text-[2.35rem] font-semibold leading-[1.07] tracking-[-0.035em] text-white sm:text-6xl lg:text-[4.35rem]"
          />

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55, duration: 0.7, ease: "easeOut" }}
            className="mx-auto mt-6 max-w-2xl text-balance text-[15px] leading-relaxed text-slate-300/75 sm:text-lg"
          >
            A smarter, faster, and more intelligent platform to collect, manage, and analyze student feedback — with a visual
            builder, a Typeform-style student experience and live analytics that turn every voice into action.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7, duration: 0.7, ease: "easeOut" }}
            className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <Magnetic strength={0.2}>
              <Link href="/login" className="btn btn-primary group w-full px-7 py-3.5 text-[15px] sm:w-auto">
                Get Started
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </Magnetic>
            <Magnetic strength={0.2}>
              <a href="#platform" className="btn btn-ghost group w-full px-7 py-3.5 text-[15px] sm:w-auto">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 transition group-hover:bg-violet-500/30">
                  <MousePointerClick className="h-3.5 w-3.5 text-violet-200" />
                </span>
                Explore Platform
              </a>
            </Magnetic>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.95, duration: 0.8 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500"
          >
            {["Typeform-style flow", "Live PostgreSQL analytics", "PDF · Excel · CSV exports"].map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-violet-400" /> {t}
              </span>
            ))}
          </motion.div>
        </div>

        <HeroPreview stats={stats} />
      </div>

      {/* live stats strip */}
      <div className="mx-auto mt-24 max-w-6xl px-5 sm:px-8">
        <Reveal>
          <div className="glass gradient-ring relative overflow-hidden rounded-3xl px-6 py-7 sm:px-10">
            <div className="grid grid-cols-2 gap-6 sm:gap-8 lg:grid-cols-4">
              {[
                { label: "Students onboarded", value: stats.students, icon: Users, suffix: "+" },
                { label: "Feedback forms live", value: stats.forms, icon: FileText, suffix: "" },
                { label: "Responses collected", value: stats.responses, icon: MessageSquareText, suffix: "+" },
                { label: "Courses covered", value: stats.courses.length, icon: BookOpen, suffix: "" },
              ].map((s, i) => (
                <div key={s.label} className={cn("relative flex flex-col items-center text-center lg:items-start lg:text-left", i > 0 && "lg:border-l lg:border-white/[0.07] lg:pl-8")}>
                  <s.icon className="mb-2 h-4 w-4 text-violet-300" />
                  <p className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                    <AnimatedCounter value={s.value} suffix={s.suffix} />
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-500">{s.label}</p>
                </div>
              ))}
            </div>
            {stats.courses.length ? (
              <div className="mask-fade-x relative mt-7 overflow-hidden border-t border-white/[0.06] pt-5">
                <div className="flex w-max animate-marquee gap-2.5">
                  {[...stats.courses, ...stats.courses, ...stats.courses, ...stats.courses].map((c, i) => (
                    <span key={`${c}-${i}`} className="chip">
                      <GraduationCap className="h-3 w-3 text-violet-300" /> {c}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* =============================== Platform overview ========================= */

const PLATFORM_FEATURES = [
  {
    icon: ListTree,
    title: "Drag & Drop Form Builder",
    description: "Compose surveys with 12 rich question types, section breaks, conditional logic and live preview — no code needed.",
    points: ["Reorder questions visually", "Conditional display logic", "6 handcrafted themes"],
    tint: "from-violet-500/25 to-indigo-500/5 text-violet-200",
  },
  {
    icon: LineChart,
    title: "Real-Time Analytics",
    description: "Every chart is computed live from responses stored in PostgreSQL — submission trends, participation, ratings and NPS.",
    points: ["Course & batch performance", "Question-level breakdowns", "Sentiment & NPS scoring"],
    tint: "from-sky-500/25 to-cyan-500/5 text-sky-200",
  },
  {
    icon: ClipboardList,
    title: "Typeform-Style Student Portal",
    description: "Students answer one beautifully animated question at a time with keyboard navigation, autosave and resume.",
    points: ["Autosave on every answer", "Progress & review screen", "Mobile-first & accessible"],
    tint: "from-cyan-500/25 to-emerald-500/5 text-cyan-200",
  },
  {
    icon: Users,
    title: "Students, Courses & Batches",
    description: "Organise your campus hierarchy, manage accounts, import rosters from CSV or Excel and inspect each student's history.",
    points: ["CSV / XLSX roster import", "Row-level error reports", "Per-student response history"],
    tint: "from-emerald-500/25 to-teal-500/5 text-emerald-200",
  },
  {
    icon: Bell,
    title: "Targeted Notifications",
    description: "Publish forms to everyone or drill down to specific courses and batches. Compose announcements that land in student inboxes.",
    points: ["Audience-scoped announcements", "Deadline & form alerts", "Read tracking"],
    tint: "from-amber-500/25 to-orange-500/5 text-amber-200",
  },
  {
    icon: FileSpreadsheet,
    title: "Reports & Exports",
    description: "Generate polished CSV, Excel and PDF reports of raw responses or a complete analytics summary in one click.",
    points: ["Formatted multi-sheet workbooks", "Branded PDF reports", "Filter-aware exports"],
    tint: "from-rose-500/25 to-fuchsia-500/5 text-rose-200",
  },
];

function PlatformSection() {
  return (
    <section id="platform" className="relative scroll-mt-24 py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          align="center"
          eyebrow="Platform overview"
          title={
            <>
              Everything you need to run a <span className="text-gradient">feedback-first campus.</span>
            </>
          }
          description="One connected workspace for administrators and students — from designing the form to exporting board-ready insights."
          className="mb-14"
        />

        <Stagger className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" amount={0.1}>
          {PLATFORM_FEATURES.map((f) => (
            <StaggerItem key={f.title} className="h-full">
              <TiltCard max={5} className="h-full">
                <div className="glass gradient-ring glass-hover relative flex h-full flex-col overflow-hidden rounded-3xl p-6 sm:p-7">
                  <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-violet-500/10 blur-2xl" />
                  <span className={cn("mb-5 grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-gradient-to-br", f.tint)}>
                    <f.icon className="h-[22px] w-[22px]" />
                  </span>
                  <h3 className="font-display text-lg font-semibold tracking-tight text-white sm:text-xl">{f.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-400">{f.description}</p>
                  <ul className="mt-5 space-y-2 border-t border-white/[0.06] pt-4">
                    {f.points.map((p) => (
                      <li key={p} className="flex items-center gap-2 text-[13px] text-slate-300/90">
                        <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-violet-500/20 text-violet-200">
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                        </span>
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
              </TiltCard>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

/* ================================ Admin showcase =========================== */

const ADMIN_POINTS = [
  { icon: Gauge, title: "Six live KPIs at a glance", text: "Students, active forms, responses, pending responses, average rating and participation rate." },
  { icon: LineChart, title: "Trends that explain themselves", text: "Submission volume and average rating over time, with period-over-period deltas." },
  { icon: Layers, title: "Performance by course & batch", text: "See which programmes are thriving and where participation needs a nudge." },
  { icon: Bell, title: "A notification centre built in", text: "Get alerted on new contact messages and push announcements to any cohort." },
];

const TREND_BARS = [34, 46, 40, 58, 52, 66, 60, 78, 70, 84, 76, 92];

function AdminShowcase() {
  return (
    <section id="admin" className="relative scroll-mt-24 overflow-hidden py-24 sm:py-28">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="orb left-[-15%] top-[20%] h-[440px] w-[440px] bg-violet-700/20" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_50%_at_80%_50%,rgba(59,130,246,0.10),transparent_70%)]" />
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
        <div>
          <Reveal>
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-200/90">
              <span className="h-1 w-1 rounded-full bg-violet-300" /> For administrators
            </span>
            <h2 className="text-balance font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
              A command centre for every voice on your campus.
            </h2>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-400">
              Publish a form in minutes, watch responses arrive in real time and drill into the numbers that matter — by course,
              batch, faculty or individual question. No spreadsheets, no guesswork.
            </p>
          </Reveal>

          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {ADMIN_POINTS.map((p, i) => (
              <Reveal key={p.title} delay={0.08 * i}>
                <div className="flex gap-3.5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-gradient-to-br from-violet-500/25 to-indigo-500/5 text-violet-200">
                    <p.icon className="h-[18px] w-[18px]" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{p.title}</h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-slate-400">{p.text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal delay={0.2}>
            <div className="mt-9 flex flex-wrap gap-3">
              <Magnetic strength={0.18}>
                <Link href="/admin" className="btn btn-primary px-5 py-3">
                  Open admin console <ArrowRight className="h-4 w-4" />
                </Link>
              </Magnetic>
              <Link href="/login" className="btn btn-ghost px-5 py-3">
                <GraduationCap className="h-4 w-4 text-violet-300" /> Student portal
              </Link>
            </div>
          </Reveal>
        </div>

        {/* insights panel mock */}
        <Reveal delay={0.1}>
          <div className="relative">
            <div aria-hidden className="absolute -inset-6 -z-10 rounded-[40px] bg-gradient-to-br from-violet-600/25 via-transparent to-cyan-500/20 blur-2xl" />
            <div className="glass-strong gradient-ring relative overflow-hidden rounded-[28px] p-5 sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="font-display text-sm font-semibold text-white">Feedback insights</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Computed live from responses</p>
                </div>
                <span className="chip border-emerald-400/20 bg-emerald-500/10 text-emerald-200">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Live
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-[1.15fr_1fr]">
                <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Submission trend</p>
                  <div className="mt-4 flex h-36 items-end gap-1.5">
                    {TREND_BARS.map((h, i) => (
                      <motion.div
                        key={i}
                        initial={{ height: 0 }}
                        whileInView={{ height: `${h}%` }}
                        viewport={{ once: true }}
                        transition={{ delay: i * 0.05, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                        className={cn("flex-1 rounded-t-md", i === TREND_BARS.length - 1 ? "bg-gradient-to-t from-violet-500 to-cyan-300" : "bg-gradient-to-t from-violet-500/20 to-indigo-400/55")}
                      />
                    ))}
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                    <span className="text-[11px] text-slate-500">Avg rating</span>
                    <span className="flex items-center gap-1 text-sm font-bold text-white">
                      4.6 <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
                    <div className="relative h-[74px] w-[74px] shrink-0">
                      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                        <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="11" />
                        <defs>
                          <linearGradient id="lp-ring" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0%" stopColor="#a78bfa" />
                            <stop offset="100%" stopColor="#22d3ee" />
                          </linearGradient>
                        </defs>
                        <motion.circle
                          cx="50"
                          cy="50"
                          r="42"
                          fill="none"
                          stroke="url(#lp-ring)"
                          strokeWidth="11"
                          strokeLinecap="round"
                          strokeDasharray={2 * Math.PI * 42}
                          initial={{ strokeDashoffset: 2 * Math.PI * 42 }}
                          whileInView={{ strokeDashoffset: 2 * Math.PI * 42 * (1 - 0.68) }}
                          viewport={{ once: true }}
                          transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1], delay: 0.25 }}
                        />
                      </svg>
                      <span className="absolute inset-0 grid place-items-center font-display text-base font-bold text-white">+68</span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-white">Net Promoter Score</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">Healthy promoter majority across courses</p>
                    </div>
                  </div>
                  <div className="flex-1 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Course performance</p>
                    <div className="mt-3 space-y-2.5">
                      {[
                        { n: "CSE", w: 86 },
                        { n: "IT", w: 74 },
                        { n: "ECE", w: 62 },
                        { n: "MEC", w: 51 },
                      ].map((c, i) => (
                        <div key={c.n} className="flex items-center gap-2.5">
                          <span className="w-8 text-[10px] font-semibold text-slate-400">{c.n}</span>
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                            <motion.div
                              initial={{ width: 0 }}
                              whileInView={{ width: `${c.w}%` }}
                              viewport={{ once: true }}
                              transition={{ delay: 0.2 + i * 0.1, duration: 0.9, ease: "easeOut" }}
                              className="h-full rounded-full bg-gradient-to-r from-violet-400 to-cyan-300"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {["PDF report", "Excel workbook", "CSV export"].map((t) => (
                  <span key={t} className="chip">
                    <Download className="h-3 w-3 text-violet-300" /> {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* =============================== Student showcase ========================== */

const DEMO_QUESTIONS = [
  { type: "STAR_RATING", title: "How would you rate the clarity of teaching in this course?", hint: "Tap a star to rate" },
  { type: "SINGLE_CHOICE", title: "Which learning format helped you learn the most?", hint: "Choose one", options: ["Live lectures", "Hands-on labs", "Self-paced material"] },
  { type: "NPS", title: "How likely are you to recommend this course to a fellow student?", hint: "0 = not likely · 10 = extremely likely" },
];

const STUDENT_POINTS = [
  "One question at a time, with smooth transitions that keep focus",
  "Autosave after every answer — students can resume on any device",
  "Keyboard-first navigation with a full review screen before submitting",
  "Deadline-aware portal showing pending, upcoming and completed forms",
];

function StudentMock() {
  const reduce = useReducedMotion();
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [rating, setRating] = useState(4);
  const [hover, setHover] = useState(0);
  const [choice, setChoice] = useState<string | null>("Hands-on labs");
  const [nps, setNps] = useState(9);

  useEffect(() => {
    if (reduce || paused) return;
    const t = setInterval(() => setIdx((v) => (v + 1) % DEMO_QUESTIONS.length), 3800);
    return () => clearInterval(t);
  }, [reduce, paused]);

  const q = DEMO_QUESTIONS[idx];

  return (
    <div className="relative mx-auto w-full max-w-[430px]" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}>
      <div aria-hidden className="absolute -inset-8 -z-10 rounded-[48px] bg-gradient-to-br from-violet-600/30 via-indigo-600/10 to-cyan-500/25 blur-3xl" />
      <div className="glass-strong gradient-ring relative overflow-hidden rounded-[32px] shadow-[0_50px_120px_-40px_rgba(76,29,149,0.7)]">
        {/* themed header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 px-6 pb-7 pt-6">
          <div className="absolute -right-10 -top-16 h-44 w-44 rounded-full bg-white/15 blur-2xl" />
          <div className="absolute -bottom-16 left-10 h-36 w-36 rounded-full bg-cyan-300/25 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur">
              <Sparkles className="h-3 w-3" /> Semester feedback
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/80">
              <Lock className="h-3 w-3" /> Autosaved
            </span>
          </div>
          <p className="relative mt-5 font-display text-xl font-semibold leading-snug text-white">Your voice shapes what comes next.</p>
          <div className="relative mt-5 h-1.5 overflow-hidden rounded-full bg-white/20">
            <motion.div
              key={idx}
              initial={{ width: `${(idx / DEMO_QUESTIONS.length) * 100 + 18}%` }}
              animate={{ width: `${((idx + 1) / DEMO_QUESTIONS.length) * 100}%` }}
              transition={{ duration: 0.7, ease: "easeOut" }}
              className="h-full rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.8)]"
            />
          </div>
          <div className="relative mt-2 flex justify-between text-[10px] font-medium text-white/75">
            <span>Question {idx + 1} of {DEMO_QUESTIONS.length + 2}</span>
            <span>{Math.round(((idx + 1) / (DEMO_QUESTIONS.length + 2)) * 100)}% complete</span>
          </div>
        </div>

        <div className="relative min-h-[240px] px-6 py-7">
          <AnimatePresence mode="wait">
            <motion.div
              key={idx}
              initial={{ opacity: 0, x: 36, filter: "blur(6px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: -36, filter: "blur(6px)" }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-violet-300/80">{q.hint}</p>
              <h4 className="mt-2 font-display text-[17px] font-semibold leading-snug text-white">{q.title}</h4>

              {q.type === "STAR_RATING" ? (
                <div className="mt-6 flex items-center gap-2.5" onMouseLeave={() => setHover(0)}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      onMouseEnter={() => setHover(n)}
                      className="transition-transform duration-200 hover:scale-125 active:scale-95"
                      aria-label={`Rate ${n} stars`}
                    >
                      <Star
                        className={cn(
                          "h-9 w-9 transition-colors duration-150",
                          n <= (hover || rating) ? "fill-amber-300 text-amber-300 drop-shadow-[0_0_10px_rgba(252,211,77,0.55)]" : "fill-white/[0.04] text-slate-600",
                        )}
                      />
                    </button>
                  ))}
                  <span className="ml-2 font-display text-sm font-semibold text-slate-300">{hover || rating} / 5</span>
                </div>
              ) : null}

              {q.type === "SINGLE_CHOICE" ? (
                <div className="mt-6 space-y-2.5">
                  {(q.options ?? []).map((o, i) => {
                    const active = choice === o;
                    return (
                      <button
                        key={o}
                        type="button"
                        onClick={() => setChoice(o)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left text-sm transition-all duration-200",
                          active
                            ? "border-violet-400/60 bg-violet-500/20 text-white shadow-[0_0_28px_-8px_rgba(139,92,246,0.7)]"
                            : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-white/25 hover:bg-white/[0.07]",
                        )}
                      >
                        <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-lg border text-[11px] font-bold", active ? "border-violet-300 bg-violet-400 text-[#150a2e]" : "border-white/15 text-slate-400")}>
                          {active ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : String.fromCharCode(65 + i)}
                        </span>
                        {o}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {q.type === "NPS" ? (
                <div className="mt-6">
                  <div className="grid grid-cols-11 gap-1">
                    {Array.from({ length: 11 }, (_, n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setNps(n)}
                        className={cn(
                          "grid h-9 place-items-center rounded-lg border text-xs font-semibold transition-all duration-150",
                          n === nps
                            ? "border-transparent bg-gradient-to-br from-violet-400 to-cyan-300 text-[#0b1022] shadow-[0_0_18px_rgba(139,92,246,0.7)]"
                            : "border-white/10 bg-white/[0.04] text-slate-400 hover:border-white/25 hover:text-white",
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2.5 flex justify-between text-[10px] text-slate-500">
                    <span>Not likely</span>
                    <span>Extremely likely</span>
                  </div>
                </div>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.06] bg-white/[0.02] px-6 py-4">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <kbd className="rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">Enter ↵</kbd>
            to continue
          </span>
          <span className="btn btn-primary btn-sm px-4">
            Next <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
}

function StudentShowcase() {
  return (
    <section id="students" className="relative scroll-mt-24 overflow-hidden py-24 sm:py-28">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="orb right-[-12%] top-[15%] h-[460px] w-[460px] bg-fuchsia-600/15" />
        <div className="orb bottom-[0%] left-[5%] h-[360px] w-[360px] bg-cyan-500/12" />
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
        <Reveal className="order-2 lg:order-1">
          <StudentMock />
        </Reveal>

        <div className="order-1 lg:order-2">
          <Reveal>
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-200/90">
              <span className="h-1 w-1 rounded-full bg-cyan-300" /> For students
            </span>
            <h2 className="text-balance font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
              Feedback that feels like a conversation, not a chore.
            </h2>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-400">
              Ditch the endless scrolling forms. Students sign in to a personal portal, see exactly what is pending and upcoming,
              and answer one focused question at a time — with progress, keyboard shortcuts and a review step before submitting.
            </p>
          </Reveal>

          <ul className="mt-8 space-y-4">
            {STUDENT_POINTS.map((p, i) => (
              <Reveal key={p} delay={0.08 * i}>
                <li className="flex items-start gap-3 text-[14.5px] text-slate-300">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-cyan-400 text-white shadow-lg shadow-violet-500/30">
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                  {p}
                </li>
              </Reveal>
            ))}
          </ul>

          <Reveal delay={0.25}>
            <div className="mt-9 flex flex-wrap gap-3">
              <Magnetic strength={0.18}>
                <Link href="/login" className="btn btn-primary px-5 py-3">
                  <GraduationCap className="h-4 w-4" /> Try the student portal
                </Link>
              </Magnetic>
              <a href="#how" className="btn btn-ghost px-5 py-3">
                See how it works <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ============================== Analytics showcase ========================= */

const QUESTION_BARS = [
  { q: "Teaching clarity", v: 96, s: "4.8" },
  { q: "Course structure", v: 90, s: "4.5" },
  { q: "Assessment fairness", v: 86, s: "4.3" },
  { q: "Lab & infrastructure", v: 82, s: "4.1" },
  { q: "Library resources", v: 78, s: "3.9" },
];

function AnalyticsShowcase() {
  return (
    <section id="analytics" className="relative scroll-mt-24 py-24 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-12 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            eyebrow="Analytics & reports"
            title={
              <>
                Numbers you can trust, <span className="text-gradient">computed live.</span>
              </>
            }
            description="Every metric is derived directly from submitted responses in PostgreSQL — filtered by date range, course, batch or form. Export the story as PDF, Excel or CSV."
          />
          <div className="flex flex-wrap gap-2">
            {[
              { icon: FileText, label: "PDF reports" },
              { icon: FileSpreadsheet, label: "Excel workbooks" },
              { icon: Download, label: "CSV exports" },
            ].map((c) => (
              <span key={c.label} className="chip px-3 py-1.5 text-xs">
                <c.icon className="h-3.5 w-3.5 text-violet-300" /> {c.label}
              </span>
            ))}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          {/* trend card */}
          <Reveal className="lg:col-span-5">
            <TiltCard max={4} className="h-full">
              <div className="glass gradient-ring relative flex h-full flex-col overflow-hidden rounded-3xl p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Submission volume</p>
                    <p className="mt-2 font-display text-3xl font-bold text-white">
                      <AnimatedCounter value={248} suffix="+" />
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                    <TrendingUp className="h-3 w-3" /> 24.6%
                  </span>
                </div>
                <div className="relative mt-6 h-[170px] w-full">
                  <svg viewBox="0 0 420 170" preserveAspectRatio="none" className="h-full w-full overflow-visible">
                    <defs>
                      <linearGradient id="lparea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.5" />
                        <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    {[30, 70, 110, 150].map((y) => (
                      <line key={y} x1="0" x2="420" y1={y} y2={y} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 6" />
                    ))}
                    <motion.path
                      d="M0 132 C 36 120, 52 126, 80 104 S 128 84, 158 92 S 214 62, 246 70 S 300 42, 330 36 S 388 28, 420 14 L 420 170 L 0 170 Z"
                      fill="url(#lparea)"
                      initial={{ opacity: 0 }}
                      whileInView={{ opacity: 1 }}
                      viewport={{ once: true }}
                      transition={{ duration: 1, delay: 0.4 }}
                    />
                    <motion.path
                      d="M0 132 C 36 120, 52 126, 80 104 S 128 84, 158 92 S 214 62, 246 70 S 300 42, 330 36 S 388 28, 420 14"
                      fill="none"
                      stroke="#c4b5fd"
                      strokeWidth="3"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      whileInView={{ pathLength: 1 }}
                      viewport={{ once: true }}
                      transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
                    />
                    <motion.circle cx="420" cy="14" r="5" fill="#fff" stroke="#a78bfa" strokeWidth="3" initial={{ scale: 0 }} whileInView={{ scale: 1 }} viewport={{ once: true }} transition={{ delay: 1.5, type: "spring" }} />
                  </svg>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-4 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-violet-400" /> Submissions</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-cyan-300" /> Avg rating trend</span>
                </div>
              </div>
            </TiltCard>
          </Reveal>

          {/* question insight card */}
          <Reveal delay={0.08} className="lg:col-span-4">
            <TiltCard max={4} className="h-full">
              <div className="glass gradient-ring relative flex h-full flex-col overflow-hidden rounded-3xl p-6">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Question-level insight</p>
                  <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
                </div>
                <p className="mt-2 font-display text-lg font-semibold text-white">Where students see strength</p>
                <div className="mt-6 flex-1 space-y-5">
                  {QUESTION_BARS.map((b, i) => (
                    <div key={b.q}>
                      <div className="mb-1.5 flex items-center justify-between text-[13px]">
                        <span className="text-slate-300">{b.q}</span>
                        <span className="tabular font-semibold text-white">{b.s}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                        <motion.div
                          initial={{ width: 0 }}
                          whileInView={{ width: `${b.v}%` }}
                          viewport={{ once: true }}
                          transition={{ delay: 0.15 + i * 0.09, duration: 1, ease: [0.22, 1, 0.36, 1] }}
                          className={cn(
                            "h-full rounded-full bg-gradient-to-r",
                            i === 0 ? "from-violet-400 via-indigo-400 to-cyan-300" : "from-violet-500/70 to-indigo-400/70",
                          )}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-5 border-t border-white/[0.06] pt-4 text-[11px] leading-relaxed text-slate-500">
                  Averages are normalised to a 5-point scale across star, numeric, slider and NPS questions.
                </p>
              </div>
            </TiltCard>
          </Reveal>

          {/* sentiment card */}
          <Reveal delay={0.16} className="lg:col-span-3">
            <TiltCard max={4} className="h-full">
              <div className="glass gradient-ring relative flex h-full flex-col overflow-hidden rounded-3xl p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Sentiment split</p>
                <div className="relative mx-auto mt-6 h-[168px] w-[168px]">
                  <div
                    className="h-full w-full rounded-full"
                    style={{ background: "conic-gradient(#a78bfa 0 68%, #22d3ee 68% 89%, #fb7185 89% 100%)" }}
                  />
                  <div className="absolute inset-[22px] flex flex-col items-center justify-center rounded-full bg-[#080b1a] shadow-inner">
                    <span className="font-display text-3xl font-bold text-white">
                      <AnimatedCounter value={68} suffix="%" />
                    </span>
                    <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-500">Positive</span>
                  </div>
                </div>
                <div className="mt-6 space-y-2.5">
                  {[
                    { label: "Promoters", value: "68%", color: "#a78bfa" },
                    { label: "Passives", value: "21%", color: "#22d3ee" },
                    { label: "Detractors", value: "11%", color: "#fb7185" },
                  ].map((s) => (
                    <div key={s.label} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-slate-400">
                        <span className="h-2 w-2 rounded-full" style={{ background: s.color }} /> {s.label}
                      </span>
                      <span className="tabular font-semibold text-slate-100">{s.value}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-auto pt-5">
                  <div className="flex items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Net Promoter Score</p>
                      <p className="mt-0.5 font-display text-xl font-bold text-emerald-300">+57</p>
                    </div>
                    <Gauge className="h-6 w-6 text-emerald-300/80" />
                  </div>
                </div>
              </div>
            </TiltCard>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ================================ How it works ============================= */

const STEPS = [
  {
    n: "01",
    icon: ListTree,
    title: "Design",
    text: "Drag questions into place, pick from 12 types, add sections, logic and a theme that matches your institution.",
    tag: "Builder",
  },
  {
    n: "02",
    icon: Target,
    title: "Target & publish",
    text: "Send to every active student or narrow it down to specific courses and batches. Schedule a start date and a deadline.",
    tag: "Audience",
  },
  {
    n: "03",
    icon: Send,
    title: "Collect",
    text: "Students answer one focused question at a time with autosave. Their progress is safe on any device.",
    tag: "Runner",
  },
  {
    n: "04",
    icon: TrendingUp,
    title: "Analyse & act",
    text: "Watch participation, ratings and sentiment update in real time, then export reports for committees and faculty.",
    tag: "Insights",
  },
];

function HowItWorks() {
  return (
    <section id="how" className="relative scroll-mt-24 overflow-hidden py-24 sm:py-28">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 h-px bg-gradient-to-r from-transparent via-violet-400/30 to-transparent" />
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          align="center"
          eyebrow="How it works"
          title={
            <>
              From blank page to boardroom in <span className="text-gradient">four steps.</span>
            </>
          }
          description="A workflow designed around how universities actually gather, interpret and act on student feedback."
          className="mb-14"
        />

        <div className="relative grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div aria-hidden className="absolute left-[12%] right-[12%] top-[52px] hidden h-px bg-gradient-to-r from-violet-500/0 via-violet-400/40 to-violet-500/0 lg:block" />
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 0.1} className="h-full">
              <div className="glass glass-hover group relative flex h-full flex-col rounded-3xl p-6 transition-transform duration-300 hover:-translate-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="relative z-10 grid h-14 w-14 place-items-center rounded-2xl border border-violet-300/25 bg-gradient-to-br from-violet-500/30 via-indigo-500/15 to-transparent text-violet-100 shadow-[0_16px_40px_-16px_rgba(139,92,246,0.8)] transition-transform duration-300 group-hover:scale-105">
                    <s.icon className="h-6 w-6" />
                  </span>
                  <span className="font-display text-4xl font-bold tracking-tight text-white/[0.07] transition-colors duration-300 group-hover:text-white/[0.13]">{s.n}</span>
                </div>
                <span className="mt-5 w-fit rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-violet-200/80">
                  {s.tag}
                </span>
                <h3 className="mt-3 font-display text-lg font-semibold text-white">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{s.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ================================= Why choose ============================== */

const WHY_CARDS = [
  {
    icon: Zap,
    title: "A flow students actually finish",
    text: "One question per screen, progress that feels encouraging, keyboard shortcuts and a review step reduce drop-off dramatically.",
    metric: "1 question at a time",
    className: "md:col-span-4 lg:col-span-4",
    accent: "from-violet-600/25 via-indigo-600/10 to-transparent",
  },
  {
    icon: ShieldCheck,
    title: "Security by design",
    text: "JWT sessions in httpOnly cookies, bcrypt password hashing, route-level middleware and login throttling — on every request.",
    metric: "httpOnly · JWT · bcrypt",
    className: "md:col-span-2 lg:col-span-2",
    accent: "from-emerald-600/20 via-teal-600/8 to-transparent",
  },
  {
    icon: Activity,
    title: "No mock dashboards",
    text: "Not a single chart is hard-coded. KPIs, trends, participation and question analysis are aggregated from your PostgreSQL records on every request.",
    metric: "Live SQL aggregation",
    className: "md:col-span-2 lg:col-span-3",
    accent: "from-sky-600/22 via-cyan-600/8 to-transparent",
  },
  {
    icon: FileSpreadsheet,
    title: "Exports committees love",
    text: "Filtered response workbooks, branded PDF summaries and analysis-ready CSV files — generated on demand and formatted for reading.",
    metric: "PDF · XLSX · CSV",
    className: "md:col-span-2 lg:col-span-3",
    accent: "from-rose-600/20 via-fuchsia-600/8 to-transparent",
  },
  {
    icon: Smartphone,
    title: "Beautiful on every screen",
    text: "From a 360px phone to a 4K monitor, the landing page, admin workspace and student runner are crafted to feel native and responsive.",
    metric: "Responsive by default",
    className: "md:col-span-3 lg:col-span-3",
    accent: "from-amber-600/20 via-orange-600/8 to-transparent",
  },
  {
    icon: Users,
    title: "Built for real campus structures",
    text: "Academic years, courses, batches and faculty are first-class citizens — so targeting, analysis and reports map to how your institution works.",
    metric: "Courses · Batches · Years",
    className: "md:col-span-3 lg:col-span-3",
    accent: "from-indigo-600/22 via-blue-600/8 to-transparent",
  },
];

function WhySection() {
  return (
    <section id="why" className="relative scroll-mt-24 py-24 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          align="center"
          eyebrow="Why PAVAN POLAKA"
          title={
            <>
              Built like a product you would <span className="text-gradient">pay for.</span>
            </>
          }
          description="Every detail — from database queries to micro-interactions — is engineered to feel fast, trustworthy and genuinely useful."
          className="mb-14"
        />

        <Stagger className="grid gap-4 md:grid-cols-6" amount={0.08}>
          {WHY_CARDS.map((c) => (
            <StaggerItem key={c.title} className={cn("h-full", c.className)}>
              <TiltCard max={3.5} className="h-full">
                <div className="glass gradient-ring glass-hover relative flex h-full flex-col overflow-hidden rounded-3xl p-6 sm:p-7">
                  <div className={cn("pointer-events-none absolute inset-0 bg-gradient-to-br opacity-70", c.accent)} />
                  <div className="relative flex items-start justify-between gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.06] text-white">
                      <c.icon className="h-5 w-5" />
                    </span>
                    <span className="chip border-white/10 bg-[#060814]/60 text-[10px] uppercase tracking-wider">{c.metric}</span>
                  </div>
                  <h3 className="relative mt-5 font-display text-lg font-semibold tracking-tight text-white sm:text-xl">{c.title}</h3>
                  <p className="relative mt-2.5 text-sm leading-relaxed text-slate-300/80">{c.text}</p>
                </div>
              </TiltCard>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

/* ==================================== FAQ ================================== */

const FAQS = [
  {
    q: "What is PAVAN POLAKA — Student Feedback Management System?",
    a: "It is a complete feedback platform for educational institutions. Administrators design forms in a visual builder, target them to courses or batches, monitor participation and ratings live, and export polished reports. Students use a focused, one-question-at-a-time portal to share feedback before the deadline.",
  },
  {
    q: "How do students access their feedback forms?",
    a: "Students sign in at the student portal with their institute email and password. The dashboard shows pending, upcoming and completed forms with deadlines. Feedback links also arrive as in-app notifications, and every form can be resumed on any device thanks to autosave.",
  },
  {
    q: "Which question types can I use in the builder?",
    a: "Twelve types are supported: single choice, multiple choice, dropdown, multiple selection, star rating, numeric rating, linear scale, NPS, Yes/No, short text, long text and section breaks. Choice questions support options, ratings support scale configuration, and any content question can have a conditional display rule.",
  },
  {
    q: "Can I target specific courses, batches, or all students?",
    a: "Yes. Every form has an audience: all active students, specific courses or specific batches. Only eligible students see the form, participation is calculated against exactly that audience, and publishing automatically notifies every eligible student who has not yet responded.",
  },
  {
    q: "Is student feedback anonymous?",
    a: "Each form has an anonymous mode. When enabled, response tables, exports and analytics never reveal which student submitted a response — the author is displayed as “Anonymous student”. When disabled, administrators can inspect a student's full submission history.",
  },
  {
    q: "How are the analytics calculated?",
    a: "Every number is aggregated live from submitted responses stored in PostgreSQL. Rating questions (star, numeric, linear scale and NPS) are normalised to a five-point scale so they can be compared fairly. You can filter analytics by date range, course, batch and form, and period-over-period deltas compare against the preceding window of equal length.",
  },
  {
    q: "What export formats are available?",
    a: "Reports can be downloaded as CSV, Excel (.xlsx) or PDF. You can export raw responses for a single form or all forms, complete with per-question answer columns, or export a full analytics summary containing overview KPIs, rating distribution, course and batch performance, faculty comparison, question analysis and form performance.",
  },
  {
    q: "How can I explore the demo?",
    a: "Use the demo accounts shown on the sign-in pages: admin@pavanpolaka.com / Admin@123 for the admin workspace, or student@pavanpolaka.com / Student@123 for the student portal. The seeded database includes live forms, a scheduled form, closed forms with history and a draft form in the builder.",
  },
];

function FaqSection() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="relative scroll-mt-24 py-24 sm:py-28">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div>
          <SectionHeading
            eyebrow="FAQ"
            title={
              <>
                Questions, <span className="text-gradient">answered.</span>
              </>
            }
            description="Everything you might want to know before exploring the platform. Still curious? Send us a message below."
          />
          <Reveal delay={0.1}>
            <div className="glass mt-8 hidden rounded-3xl p-6 lg:block">
              <Quote className="h-6 w-6 text-violet-300" />
              <p className="mt-3 font-display text-lg font-medium leading-relaxed text-slate-200">
                “The best feedback system is the one students actually complete — and the one faculty actually read.”
              </p>
              <div className="mt-5 flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-violet-500 via-indigo-500 to-cyan-400 font-display text-sm font-bold text-white">
                  PP
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">Pavan Polaka</p>
                  <p className="text-xs text-slate-500">Creator of the platform</p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        <div className="space-y-3">
          {FAQS.map((f, i) => {
            const isOpen = open === i;
            return (
              <Reveal key={f.q} delay={Math.min(i * 0.04, 0.24)}>
                <div
                  className={cn(
                    "glass overflow-hidden rounded-2xl transition-colors duration-300",
                    isOpen ? "border-violet-400/25 bg-violet-500/[0.05]" : "hover:border-white/15",
                  )}
                >
                  <button
                    onClick={() => setOpen(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left sm:px-6"
                  >
                    <span className={cn("text-[14.5px] font-medium transition-colors sm:text-[15px]", isOpen ? "text-white" : "text-slate-200")}>
                      {f.q}
                    </span>
                    <span
                      className={cn(
                        "grid h-7 w-7 shrink-0 place-items-center rounded-full border transition-all duration-300",
                        isOpen ? "rotate-180 border-violet-300/40 bg-violet-500/25 text-violet-100" : "border-white/10 bg-white/[0.04] text-slate-400",
                      )}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen ? (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <p className="px-5 pb-5 text-sm leading-relaxed text-slate-400 sm:px-6">{f.a}</p>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ================================== Contact ================================ */

function ContactSection() {
  const toast = useToast();
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.name.trim().length < 2 || !form.email.includes("@") || form.subject.trim().length < 3 || form.message.trim().length < 10) {
      setError("Please complete every field — the message should be at least 10 characters.");
      return;
    }
    setSending(true);
    try {
      await api("/api/contact", { method: "POST", body: form });
      setSent(true);
      toast.success("Message sent", "The administration will get back to you shortly.");
    } catch (err) {
      const msg = (err as Error).message || "Could not send your message. Please try again.";
      setError(msg);
      toast.error("Could not send message", msg);
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="contact" className="relative scroll-mt-24 py-24 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="glass-strong gradient-ring relative overflow-hidden rounded-[32px] p-6 sm:p-10 lg:p-12">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
            <div className="orb left-[-10%] top-[-30%] h-[380px] w-[380px] bg-violet-600/25" />
            <div className="orb bottom-[-40%] right-[-5%] h-[360px] w-[360px] bg-cyan-500/15" />
            <div className="bg-grid-sm mask-fade-radial absolute inset-0 opacity-50" />
          </div>

          <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
            <div>
              <SectionHeading
                eyebrow="Get in touch"
                title={
                  <>
                    Let&apos;s build a <span className="text-gradient">feedback culture</span> together.
                  </>
                }
                description="Questions about deploying the platform for your institution, importing your roster or tailoring reports? Send a note — it lands straight in the admin notification centre."
              />
              <div className="mt-8 space-y-4">
                {[
                  { icon: Mail, title: "Email", text: "admin@pavanpolaka.com" },
                  { icon: Bell, title: "In-app", text: "Messages appear in the admin notification centre instantly" },
                  { icon: Clock, title: "Response time", text: "Usually within one working day" },
                ].map((c) => (
                  <div key={c.title} className="flex items-start gap-3.5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-violet-200">
                      <c.icon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">{c.title}</p>
                      <p className="mt-0.5 text-[13px] text-slate-400">{c.text}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-8 rounded-2xl border border-violet-400/20 bg-violet-500/[0.07] p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-200">
                  <Sparkles className="h-3.5 w-3.5" /> Demo credentials
                </p>
                <div className="mt-3 grid gap-2 text-[12.5px] sm:grid-cols-2">
                  <div className="rounded-xl bg-[#050714]/60 px-3 py-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Administrator</p>
                    <p className="mt-1 font-mono text-[11.5px] text-slate-200">admin@pavanpolaka.com</p>
                    <p className="font-mono text-[11.5px] text-slate-400">Admin@123</p>
                  </div>
                  <div className="rounded-xl bg-[#050714]/60 px-3 py-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Student</p>
                    <p className="mt-1 font-mono text-[11.5px] text-slate-200">student@pavanpolaka.com</p>
                    <p className="font-mono text-[11.5px] text-slate-400">Student@123</p>
                  </div>
                </div>
              </div>
            </div>

            <Reveal delay={0.1}>
              <div className="glass relative h-full rounded-3xl p-6 sm:p-7">
                <AnimatePresence mode="wait">
                  {sent ? (
                    <motion.div
                      key="sent"
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex h-full min-h-[380px] flex-col items-center justify-center text-center"
                    >
                      <motion.span
                        initial={{ scale: 0, rotate: -30 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: "spring", stiffness: 260, damping: 16 }}
                        className="grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-cyan-400 text-white shadow-[0_20px_60px_-15px_rgba(52,211,153,0.7)]"
                      >
                        <PartyPopper className="h-9 w-9" />
                      </motion.span>
                      <h3 className="mt-6 font-display text-2xl font-semibold text-white">Message sent!</h3>
                      <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-400">
                        Thanks for reaching out, {form.name.split(" ")[0]}. Your message has been delivered to the admin
                        notification centre.
                      </p>
                      <button
                        onClick={() => {
                          setSent(false);
                          setForm({ name: "", email: "", subject: "", message: "" });
                        }}
                        className="btn btn-ghost mt-7"
                      >
                        Send another message
                      </button>
                    </motion.div>
                  ) : (
                    <motion.form key="form" onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4" noValidate>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="label" htmlFor="ct-name">Full name</label>
                          <input id="ct-name" className="input-base" placeholder="Aarav Sharma" value={form.name} onChange={set("name")} autoComplete="name" required />
                        </div>
                        <div>
                          <label className="label" htmlFor="ct-email">Email address</label>
                          <input id="ct-email" type="email" className="input-base" placeholder="you@university.edu" value={form.email} onChange={set("email")} autoComplete="email" required />
                        </div>
                      </div>
                      <div>
                        <label className="label" htmlFor="ct-subject">Subject</label>
                        <input id="ct-subject" className="input-base" placeholder="Deploying the platform for our campus" value={form.subject} onChange={set("subject")} required />
                      </div>
                      <div>
                        <label className="label" htmlFor="ct-message">Message</label>
                        <textarea id="ct-message" className="input-base min-h-[150px]" placeholder="Tell us a little about your institution and what you would like to achieve…" value={form.message} onChange={set("message")} required />
                      </div>
                      {error ? (
                        <p className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                          <X className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
                        </p>
                      ) : null}
                      <button type="submit" disabled={sending} className="btn btn-primary w-full py-3.5 text-[15px]">
                        {sending ? (
                          <>
                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Sending…
                          </>
                        ) : (
                          <>
                            Send message <Send className="h-4 w-4" />
                          </>
                        )}
                      </button>
                      <p className="text-center text-[11px] text-slate-500">Your details are only used to respond to this enquiry.</p>
                    </motion.form>
                  )}
                </AnimatePresence>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

/* =================================== Footer ================================ */

function Footer() {
  return (
    <footer className="relative border-t border-white/[0.06] pt-16">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid gap-10 pb-12 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Brand />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-500">
              A premium Student Feedback Management System for modern institutions — collect, understand and act on every voice.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="chip"><ShieldCheck className="h-3 w-3 text-emerald-300" /> Secure by design</span>
              <span className="chip"><Activity className="h-3 w-3 text-violet-300" /> Real-time data</span>
            </div>
          </div>

          {[
            { title: "Platform", links: [["Overview", "#platform"], ["Admin workspace", "#admin"], ["Student portal", "#students"], ["Analytics", "#analytics"]] },
            { title: "Explore", links: [["How it works", "#how"], ["Why choose us", "#why"], ["FAQ", "#faq"], ["Contact", "#contact"]] },
            { title: "Access", links: [["Student sign in", "/login"], ["Admin console", "/admin"], ["Question builder", "/admin"], ["Reports & exports", "/admin"]] },
          ].map((col) => (
            <div key={col.title}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">{col.title}</p>
              <ul className="mt-4 space-y-2.5">
                {col.links.map(([label, href]) => (
                  <li key={label}>
                    {href.startsWith("#") ? (
                      <a href={href} className="group inline-flex items-center gap-1 text-sm text-slate-400 transition hover:text-white">
                        {label}
                        <ArrowUpRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
                      </a>
                    ) : (
                      <Link href={href} className="group inline-flex items-center gap-1 text-sm text-slate-400 transition hover:text-white">
                        {label}
                        <ArrowUpRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.06] py-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} PAVAN POLAKA — Student Feedback Management System. All rights reserved.</p>
          <p className="flex items-center gap-1.5">
            Crafted with <span className="text-rose-400">♥</span> using Next.js, Prisma &amp; PostgreSQL
          </p>
        </div>
      </div>
    </footer>
  );
}

/* ================================== Landing ================================ */

export function LandingPage({ stats }: { stats: LandingStats }) {
  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#04050d]">
      <Navbar />
      <main>
        <Hero stats={stats} />
        <PlatformSection />
        <AdminShowcase />
        <StudentShowcase />
        <AnalyticsShowcase />
        <HowItWorks />
        <WhySection />
        <FaqSection />
        <ContactSection />
      </main>
      <Footer />
    </div>
  );
}
