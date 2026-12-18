"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Bell,
  BookOpen,
  GraduationCap,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { Avatar } from "@/components/ui/misc";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";

type StudentInfo = {
  name: string;
  email: string;
  rollNumber: string;
  course: string | null;
  batch: string | null;
};

const NAV: { href: string; label: string; short: string; icon: LucideIcon; exact?: boolean; badgeKey?: "unread" }[] = [
  { href: "/student", label: "My Dashboard", short: "Home", icon: LayoutDashboard, exact: true },
  { href: "/student/history", label: "Feedback History", short: "History", icon: History },
  { href: "/student/notifications", label: "Notifications", short: "Alerts", icon: Bell, badgeKey: "unread" },
  { href: "/student/profile", label: "Profile & Security", short: "Profile", icon: UserRound },
];

function useActive() {
  const pathname = usePathname();
  const match = NAV.filter((n) => (n.exact ? pathname === n.href : pathname === n.href || pathname.startsWith(n.href + "/"))).sort(
    (a, b) => b.href.length - a.href.length,
  )[0];
  return match?.href ?? "/student";
}

function SidebarBody({
  student,
  unread,
  onNavigate,
  onLogout,
}: {
  student: StudentInfo;
  unread: number;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  const active = useActive();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[72px] items-center border-b border-white/[0.06] px-5">
        <Brand href="/student" size="md" tagline />
      </div>

      <div className="mx-4 mt-4 rounded-2xl border border-white/[0.07] bg-gradient-to-br from-violet-500/[0.12] via-white/[0.03] to-cyan-500/[0.06] p-3.5">
        <div className="flex items-center gap-3">
          <Avatar name={student.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-semibold text-white">{student.name}</p>
            <p className="truncate text-[11px] text-slate-500">{student.rollNumber}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {student.course ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-300">
              <BookOpen className="h-3 w-3 text-violet-300" /> {student.course}
            </span>
          ) : null}
          {student.batch ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-300">
              <GraduationCap className="h-3 w-3 text-cyan-300" /> {student.batch}
            </span>
          ) : null}
        </div>
      </div>

      <nav className="mt-5 flex-1 space-y-1 px-3">
        <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-600">Student portal</p>
        {NAV.map((item) => {
          const isActive = active === item.href;
          const Icon = item.icon;
          const badge = item.badgeKey === "unread" ? unread : 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors duration-200",
                isActive ? "text-white" : "text-slate-400 hover:text-slate-100",
              )}
            >
              {isActive ? (
                <span className="absolute inset-0 rounded-xl border border-white/10 bg-gradient-to-r from-violet-500/25 via-indigo-500/15 to-transparent shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                  <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-violet-300 to-cyan-300 shadow-[0_0_12px_rgba(167,139,250,0.9)]" />
                </span>
              ) : null}
              <Icon className={cn("relative h-[17px] w-[17px] shrink-0 transition-transform duration-200 group-hover:scale-110", isActive && "text-violet-200")} strokeWidth={2} />
              <span className="relative flex-1 truncate">{item.label}</span>
              {badge > 0 ? (
                <span className="relative flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-500 px-1.5 text-[10px] font-bold text-white shadow-lg shadow-violet-500/30">
                  {badge > 99 ? "99+" : badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-3 p-4">
        <div className="rounded-2xl border border-cyan-400/15 bg-cyan-500/[0.05] p-3.5">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-cyan-200">
            <Sparkles className="h-3.5 w-3.5" /> Why your voice matters
          </div>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-400">
            Every response is recorded instantly and rolls up into live analytics that faculty and administrators use to improve courses, teaching and campus life.
          </p>
        </div>
        <button
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-200"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </div>
  );
}

export function StudentShell({ student, unread, children }: { student: StudentInfo; unread: number; children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [localUnread, setLocalUnread] = useState(unread);
  const router = useRouter();
  const toast = useToast();
  const pathname = usePathname();
  const active = useActive();
  const title = NAV.find((n) => n.href === active)?.label ?? "My Dashboard";

  useEffect(() => setLocalUnread(unread), [unread]);
  useEffect(() => setMobileOpen(false), [pathname]);

  const logout = async () => {
    try {
      await api("/api/auth/student/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
    toast.success("Signed out", "See you next time.");
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="relative min-h-screen">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#04050d]">
        <div className="orb left-[-10%] top-[-12%] h-[460px] w-[460px] bg-violet-600/20" />
        <div className="orb right-[-8%] top-[18%] h-[380px] w-[380px] bg-sky-500/12" />
        <div className="orb bottom-[-15%] left-[30%] h-[420px] w-[420px] bg-fuchsia-600/10" />
        <div className="bg-grid mask-fade-b absolute inset-0 opacity-40" />
      </div>

      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[276px] border-r border-white/[0.06] bg-[#060814]/85 backdrop-blur-2xl lg:block">
        <SidebarBody student={student} unread={localUnread} onLogout={() => void logout()} />
      </aside>

      {/* mobile drawer */}
      <AnimatePresence>
        {mobileOpen ? (
          <div className="fixed inset-0 z-[100] lg:hidden">
            <motion.div className="absolute inset-0 bg-black/70 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
              className="absolute inset-y-0 left-0 w-[286px] border-r border-white/10 bg-[#060814]/95 backdrop-blur-2xl"
            >
              <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-5 z-10 rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close menu">
                <X className="h-4 w-4" />
              </button>
              <SidebarBody student={student} unread={localUnread} onNavigate={() => setMobileOpen(false)} onLogout={() => void logout()} />
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>

      <div className="flex min-h-screen flex-col lg:pl-[276px]">
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#04050d]/70 backdrop-blur-xl">
          <div className="flex h-[64px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button onClick={() => setMobileOpen(true)} className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-300 lg:hidden" aria-label="Open menu">
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Student portal</span>
                <span className="text-slate-700">/</span>
                <span className="truncate text-slate-400">{title}</span>
              </div>
              <h1 className="truncate font-display text-[15px] font-semibold text-white sm:text-base">{title}</h1>
            </div>

            <Link
              href="/student/notifications"
              className="relative rounded-xl border border-white/10 bg-white/[0.03] p-2 text-slate-300 transition hover:border-white/20 hover:text-white"
              aria-label={`Notifications${localUnread ? `, ${localUnread} unread` : ""}`}
            >
              <Bell className="h-4 w-4" />
              {localUnread > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-orange-500 px-1 text-[9px] font-bold text-white">
                  {localUnread > 9 ? "9+" : localUnread}
                </span>
              ) : null}
            </Link>
            <Link href="/student/profile" className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-1 pr-1.5 transition hover:border-white/20" aria-label="Open profile">
              <Avatar name={student.name} size="sm" className="h-7 w-7 text-[10px]" />
              <ArrowRight className="hidden h-3.5 w-3.5 text-slate-500 sm:block" />
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8">{children}</main>

        <footer className="hidden border-t border-white/[0.05] px-6 py-4 text-center text-[11px] text-slate-600 lg:block">
          © {new Date().getFullYear()} PAVAN POLAKA · Student Feedback Management System
        </footer>
      </div>

      {/* mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#060814]/92 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl lg:hidden" aria-label="Portal navigation">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {NAV.map((item) => {
            const isActive = active === item.href;
            const Icon = item.icon;
            const badge = item.badgeKey === "unread" ? localUnread : 0;
            return (
              <Link key={item.href} href={item.href} className={cn("relative flex flex-col items-center gap-1 py-3 text-[10.5px] font-medium transition-colors", isActive ? "text-white" : "text-slate-500")}>
                {isActive ? <span className="absolute inset-x-5 top-0 h-[2.5px] rounded-b-full bg-gradient-to-r from-violet-400 to-cyan-300 shadow-[0_0_12px_rgba(167,139,250,0.8)]" /> : null}
                <span className="relative">
                  <Icon className={cn("h-[19px] w-[19px]", isActive && "text-violet-200")} />
                  {badge > 0 ? <span className="absolute -right-2 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[8px] font-bold text-white">{badge > 9 ? "9+" : badge}</span> : null}
                </span>
                {item.short}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
