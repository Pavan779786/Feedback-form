"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Bell,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ExternalLink,
  FileDown,
  FileText,
  GraduationCap,
  Layers,
  LayoutDashboard,
  ListTree,
  LogOut,
  Menu,
  MessageSquareText,
  PanelsTopLeft,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/client";
import { cn, initials, timeAgo } from "@/lib/utils";
import { Avatar } from "@/components/ui/misc";
import { useToast } from "@/components/providers/toast-provider";

type NavItem = { href: string; label: string; icon: LucideIcon; badge?: number; group: string };

const NAV: Omit<NavItem, "group">[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/feedback", label: "Feedback Management", icon: FileText },
  { href: "/admin/builder", label: "Question Builder", icon: ListTree },
  { href: "/admin/students", label: "Students", icon: Users },
  { href: "/admin/courses", label: "Courses", icon: BookOpen },
  { href: "/admin/batches", label: "Batches", icon: Layers },
  { href: "/admin/responses", label: "Responses", icon: MessageSquareText },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/reports", label: "Reports", icon: FileDown },
  { href: "/admin/notifications", label: "Notifications", icon: Bell },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

const GROUPS: { name: string; hrefs: string[] }[] = [
  { name: "Workspace", hrefs: ["/admin", "/admin/feedback", "/admin/builder", "/admin/responses"] },
  { name: "People", hrefs: ["/admin/students", "/admin/courses", "/admin/batches"] },
  { name: "Intelligence", hrefs: ["/admin/analytics", "/admin/reports"] },
  { name: "System", hrefs: ["/admin/notifications", "/admin/settings"] },
];

function useActiveHref() {
  const pathname = usePathname();
  if (pathname === "/admin") return "/admin";
  if (pathname.includes("/builder")) return "/admin/builder";
  const match = NAV.filter((n) => n.href !== "/admin" && (pathname === n.href || pathname.startsWith(n.href + "/"))).sort(
    (a, b) => b.href.length - a.href.length,
  )[0];
  return match?.href ?? "/admin";
}

/* ------------------------------- Brand mark -------------------------------- */

export function BrandMark({ size = "md", compact = false }: { size?: "sm" | "md" | "lg"; compact?: boolean }) {
  const box = size === "lg" ? "h-11 w-11" : size === "sm" ? "h-8 w-8" : "h-9 w-9";
  const text = size === "lg" ? "text-lg" : "text-[13px]";
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label="PAVAN POLAKA home">
      <span className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-violet-500 via-indigo-500 to-cyan-400 shadow-lg shadow-violet-500/30", box)}>
        <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.5),transparent_55%)]" />
        <Sparkles className={cn("relative text-white", size === "lg" ? "h-5 w-5" : "h-4 w-4")} strokeWidth={2.2} />
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className={cn("font-display font-bold tracking-[0.14em] text-white", text)}>PAVAN POLAKA</span>
          <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.22em] text-slate-500">Student Feedback OS</span>
        </span>
      ) : null}
    </Link>
  );
}

/* --------------------------------- Sidebar -------------------------------- */

function SidebarBody({
  admin,
  unread,
  collapsed,
  onNavigate,
  onToggle,
  onLogout,
}: {
  admin: { name: string; email: string; role: string };
  unread: number;
  collapsed: boolean;
  onNavigate?: () => void;
  onToggle?: () => void;
  onLogout: () => void;
}) {
  const activeHref = useActiveHref();
  const items: NavItem[] = NAV.map((n) => ({ ...n, group: GROUPS.find((g) => g.hrefs.includes(n.href))?.name ?? "", badge: n.href === "/admin/notifications" ? unread : undefined }));

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-[72px] items-center border-b border-white/[0.06] px-5", collapsed && "justify-center px-3")}>
        {collapsed ? <BrandMark compact /> : <BrandMark />}
      </div>

      {!collapsed ? (
        <div className="mx-4 mt-4 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3">
          <div className="flex items-center gap-3">
            <Avatar name={admin.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-white">{admin.name}</p>
              <p className="truncate text-[11px] text-slate-500">{admin.email}</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-violet-400/20 bg-violet-500/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-violet-200">
            <ShieldCheck className="h-3 w-3" />
            {admin.role === "SUPER_ADMIN" ? "Super Admin" : "Administrator"}
          </div>
        </div>
      ) : (
        <div className="mt-4 flex justify-center">
          <Avatar name={admin.name} size="sm" />
        </div>
      )}

      <nav className="no-scrollbar mt-4 flex-1 space-y-4 overflow-y-auto px-3 pb-4">
        {GROUPS.map((group) => (
          <div key={group.name}>
            {!collapsed ? <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-600">{group.name}</p> : <div className="mx-auto mb-2 h-px w-6 bg-white/[0.07]" />}
            <ul className="space-y-1">
              {items
                .filter((i) => i.group === group.name)
                .map((item) => {
                  const active = activeHref === item.href;
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        title={collapsed ? item.label : undefined}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors duration-200",
                          collapsed && "justify-center px-2",
                          active ? "text-white" : "text-slate-400 hover:text-slate-100",
                        )}
                      >
                        {active ? (
                          <motion.span
                            layoutId="admin-nav-active"
                            transition={{ type: "spring", stiffness: 420, damping: 34 }}
                            className="absolute inset-0 rounded-xl border border-white/10 bg-gradient-to-r from-violet-500/25 via-indigo-500/15 to-transparent shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                          >
                            <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-violet-300 to-cyan-300 shadow-[0_0_12px_rgba(167,139,250,0.9)]" />
                          </motion.span>
                        ) : null}
                        <Icon className={cn("relative h-[17px] w-[17px] shrink-0 transition-transform duration-200 group-hover:scale-110", active && "text-violet-200")} strokeWidth={2} />
                        {!collapsed ? <span className="relative flex-1 truncate">{item.label}</span> : null}
                        {!collapsed && item.badge ? (
                          <span className="relative flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-500 px-1.5 text-[10px] font-bold text-white shadow-lg shadow-violet-500/30">
                            {item.badge > 99 ? "99+" : item.badge}
                          </span>
                        ) : null}
                        {collapsed && item.badge ? <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-violet-400" /> : null}
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/[0.06] p-3">
        {!collapsed ? (
          <div className="mb-3 rounded-xl border border-emerald-400/15 bg-emerald-500/[0.06] px-3 py-2.5">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-300">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              PostgreSQL connected
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-slate-500">All metrics are computed live from your database.</p>
          </div>
        ) : null}
        <button
          onClick={onLogout}
          className={cn(
            "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-200",
            collapsed && "justify-center px-2",
          )}
          title={collapsed ? "Sign out" : undefined}
        >
          <LogOut className="h-4 w-4" />
          {!collapsed ? "Sign out" : null}
        </button>
        {onToggle ? (
          <button
            onClick={onToggle}
            className={cn("mt-1 hidden w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-500 transition hover:bg-white/[0.05] hover:text-slate-200 lg:flex", collapsed && "justify-center px-2")}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <ChevronLeft className={cn("h-4 w-4 transition-transform", collapsed && "rotate-180")} />
            {!collapsed ? "Collapse" : null}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/* ---------------------------------- Shell --------------------------------- */

export function AdminShell({
  admin,
  unread,
  children,
}: {
  admin: { name: string; email: string; role: string };
  unread: number;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<{ id: string; title: string; message: string; isRead: boolean; createdAt: string; type: string }[]>([]);
  const [loadingBell, setLoadingBell] = useState(false);
  const [localUnread, setLocalUnread] = useState(unread);
  const router = useRouter();
  const activeHref = useActiveHref();
  const title = NAV.find((n) => n.href === activeHref)?.label ?? "Overview";
  const toast = useToast();
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => setLocalUnread(unread), [unread]);
  useEffect(() => {
    setMobileOpen(false);
    setBellOpen(false);
    setMenuOpen(false);
  }, [usePathnameSafe()]);

  const loadNotifications = useCallback(async () => {
    setLoadingBell(true);
    try {
      const data = await api<{ notifications: typeof notifications }>("/api/admin/notifications");
      setNotifications(data.notifications.slice(0, 7));
    } catch {
      /* silent */
    } finally {
      setLoadingBell(false);
    }
  }, []);

  const openBell = () => {
    setBellOpen((v) => !v);
    setMenuOpen(false);
    if (!bellOpen) void loadNotifications();
  };

  const markAllRead = async () => {
    try {
      await api("/api/admin/notifications", { method: "PATCH", body: { all: true, kind: "notification" } });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setLocalUnread(0);
      router.refresh();
      toast.success("All notifications marked as read");
    } catch (e) {
      toast.error("Could not update notifications", (e as Error).message);
    }
  };

  const logout = async () => {
    try {
      await api("/api/auth/admin/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
    router.push("/admin/login");
    router.refresh();
  };

  return (
    <div className="relative min-h-screen">
      {/* ambient background */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#04050d]">
        <div className="orb left-[-10%] top-[-12%] h-[460px] w-[460px] bg-violet-600/20" />
        <div className="orb right-[-8%] top-[18%] h-[380px] w-[380px] bg-sky-500/12" />
        <div className="orb bottom-[-15%] left-[30%] h-[420px] w-[420px] bg-fuchsia-600/10" />
        <div className="bg-grid mask-fade-b absolute inset-0 opacity-40" />
      </div>

      {/* desktop sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden border-r border-white/[0.06] bg-[#060814]/85 backdrop-blur-2xl transition-[width] duration-300 ease-out lg:block",
          collapsed ? "w-[88px]" : "w-[276px]",
        )}
      >
        <SidebarBody admin={admin} unread={localUnread} collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} onLogout={() => void logout()} />
      </aside>

      {/* mobile sidebar */}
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
              <SidebarBody admin={admin} unread={localUnread} collapsed={false} onNavigate={() => setMobileOpen(false)} onLogout={() => void logout()} />
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>

      {/* main column */}
      <div className={cn("flex min-h-screen flex-col transition-[padding] duration-300 ease-out", collapsed ? "lg:pl-[88px]" : "lg:pl-[276px]")}>
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#04050d]/70 backdrop-blur-xl">
          <div className="flex h-[64px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button onClick={() => setMobileOpen(true)} className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-300 lg:hidden" aria-label="Open menu">
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                <PanelsTopLeft className="h-3.5 w-3.5" />
                <span>Admin</span>
                <span className="text-slate-700">/</span>
                <span className="truncate text-slate-400">{title}</span>
              </div>
              <h1 className="truncate font-display text-[15px] font-semibold text-white sm:text-base">{title}</h1>
            </div>

            <div className="hidden items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-[11px] text-slate-400 md:flex">
              <GraduationCap className="h-3.5 w-3.5 text-violet-300" />
              <span className="max-w-[180px] truncate">{admin.name}</span>
              <span className="text-slate-700">·</span>
              <span className="text-slate-500">Feedback workspace</span>
            </div>

            <Link href="/" target="_blank" className="hidden rounded-xl border border-white/10 bg-white/[0.03] p-2 text-slate-400 transition hover:text-white sm:block" title="Open public website">
              <ExternalLink className="h-4 w-4" />
            </Link>

            {/* bell */}
            <div className="relative">
              <button onClick={openBell} className="relative rounded-xl border border-white/10 bg-white/[0.03] p-2 text-slate-300 transition hover:border-white/20 hover:text-white" aria-label="Notifications">
                <Bell className="h-4 w-4" />
                {localUnread > 0 ? <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-orange-500 px-1 text-[9px] font-bold text-white">{localUnread > 9 ? "9+" : localUnread}</span> : null}
              </button>
              <AnimatePresence>
                {bellOpen ? (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setBellOpen(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 z-50 mt-2 w-[330px] overflow-hidden rounded-2xl border border-white/10 bg-[#0a0e1f]/97 shadow-2xl shadow-black/60 backdrop-blur-2xl sm:w-[380px]"
                    >
                      <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                        <p className="text-sm font-semibold text-white">Notifications</p>
                        <button onClick={() => void markAllRead()} className="text-[11px] font-medium text-violet-300 hover:text-violet-200">
                          Mark all read
                        </button>
                      </div>
                      <div className="max-h-[360px] overflow-y-auto">
                        {loadingBell && !notifications.length ? (
                          <div className="space-y-2 p-4">
                            <div className="skeleton h-12 w-full" />
                            <div className="skeleton h-12 w-full" />
                          </div>
                        ) : notifications.length === 0 ? (
                          <p className="px-4 py-8 text-center text-xs text-slate-500">You&apos;re all caught up.</p>
                        ) : (
                          <ul className="divide-y divide-white/[0.05]">
                            {notifications.map((n) => (
                              <li key={n.id} className={cn("flex gap-3 px-4 py-3 transition hover:bg-white/[0.03]", !n.isRead && "bg-violet-500/[0.05]")}>
                                <span className={cn("mt-1 h-1.5 w-1.5 shrink-0 rounded-full", n.isRead ? "bg-slate-600" : "bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.9)]")} />
                                <div className="min-w-0">
                                  <p className="text-[13px] font-medium text-slate-100">{n.title}</p>
                                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-500">{n.message}</p>
                                  <p className="mt-1 text-[10px] text-slate-600">{timeAgo(n.createdAt)}</p>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <Link href="/admin/notifications" onClick={() => setBellOpen(false)} className="block border-t border-white/[0.07] px-4 py-2.5 text-center text-xs font-medium text-violet-300 hover:bg-white/[0.03]">
                        Open notification centre
                      </Link>
                    </motion.div>
                  </>
                ) : null}
              </AnimatePresence>
            </div>

            {/* profile */}
            <div className="relative">
              <button onClick={() => { setMenuOpen((v) => !v); setBellOpen(false); }} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-1 pr-1.5 transition hover:border-white/20" aria-label="Account menu">
                <Avatar name={admin.name} size="sm" className="h-7 w-7 text-[10px]" />
                <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
              </button>
              <AnimatePresence>
                {menuOpen ? (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-white/10 bg-[#0a0e1f]/97 p-1.5 shadow-2xl shadow-black/60 backdrop-blur-2xl"
                    >
                      <div className="px-3 py-2.5">
                        <p className="truncate text-sm font-semibold text-white">{admin.name}</p>
                        <p className="truncate text-[11px] text-slate-500">{admin.email}</p>
                      </div>
                      <div className="my-1 h-px bg-white/[0.06]" />
                      <Link href="/admin/settings" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-slate-300 hover:bg-white/[0.06] hover:text-white">
                        <Settings className="h-4 w-4" /> Settings
                      </Link>
                      <Link href="/" target="_blank" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-slate-300 hover:bg-white/[0.06] hover:text-white">
                        <ExternalLink className="h-4 w-4" /> Public website
                      </Link>
                      <button onClick={() => void logout()} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-rose-300 hover:bg-rose-500/10">
                        <LogOut className="h-4 w-4" /> Sign out
                      </button>
                    </motion.div>
                  </>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>

        <footer className="border-t border-white/[0.05] px-6 py-4 text-center text-[11px] text-slate-600">
          © {new Date().getFullYear()} PAVAN POLAKA · Student Feedback Management System · <span className="text-slate-500">All data served live from PostgreSQL</span>
        </footer>
      </div>
    </div>
  );
}

function usePathnameSafe() {
  const pathname = usePathname();
  return pathname;
}

/* ------------------------------ Page heading ------------------------------ */

export function AdminPageHeader({
  title,
  description,
  actions,
  eyebrow,
  icon: Icon,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.035] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-violet-200/90">
            <span className="h-1 w-1 rounded-full bg-violet-300" />
            {eyebrow}
          </span>
        ) : null}
        <div className="flex items-center gap-2.5">
          {Icon ? (
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-violet-500/25 to-indigo-500/10 text-violet-200">
              <Icon className="h-[18px] w-[18px]" />
            </span>
          ) : null}
          <h2 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-[28px]">{title}</h2>
        </div>
        {description ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function adminInitials(name: string) {
  return initials(name);
}
