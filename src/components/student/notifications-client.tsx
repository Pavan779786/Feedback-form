"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Bell, BellOff, CalendarClock, Check, CheckCheck, FileText, Megaphone, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { EmptyState } from "@/components/ui/misc";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/client";
import { cn, formatDateTime, timeAgo } from "@/lib/utils";

export type StudentNotification = {
  id: string;
  title: string;
  message: string;
  type: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
};

const TYPE_META: Record<string, { label: string; icon: typeof Bell; box: string; dot: string }> = {
  FORM: { label: "Feedback form", icon: FileText, box: "border-violet-400/25 bg-violet-500/10 text-violet-200", dot: "bg-violet-400" },
  DEADLINE: { label: "Deadline", icon: CalendarClock, box: "border-amber-400/25 bg-amber-500/10 text-amber-200", dot: "bg-amber-400" },
  ANNOUNCEMENT: { label: "Announcement", icon: Megaphone, box: "border-sky-400/25 bg-sky-500/10 text-sky-200", dot: "bg-sky-400" },
  SYSTEM: { label: "System", icon: ShieldCheck, box: "border-white/10 bg-white/[0.04] text-slate-300", dot: "bg-slate-400" },
};

function metaFor(type: string) {
  return TYPE_META[type] ?? TYPE_META.SYSTEM;
}

export function StudentNotificationsClient({ initial }: { initial: StudentNotification[] }) {
  const router = useRouter();
  const toast = useToast();
  const [items, setItems] = useState<StudentNotification[]>(initial);
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const unreadCount = useMemo(() => items.filter((n) => !n.isRead).length, [items]);

  const load = async () => {
    setRefreshing(true);
    try {
      const res = await api<{ notifications: StudentNotification[] }>("/api/student/notifications");
      setItems(res.notifications);
      router.refresh();
    } catch (e) {
      toast.error("Could not refresh notifications", (e as Error).message);
    } finally {
      setRefreshing(false);
    }
  };

  const markRead = async (id: string, refresh = true) => {
    const prev = items;
    setItems((list) => list.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    try {
      await api("/api/student/notifications", { method: "PATCH", body: { ids: [id], isRead: true } });
      if (refresh) router.refresh();
    } catch (e) {
      setItems(prev);
      toast.error("Could not update notification", (e as Error).message);
    }
  };

  const markAllRead = async () => {
    if (unreadCount === 0) return;
    setMarkingAll(true);
    const prev = items;
    setItems((list) => list.map((n) => ({ ...n, isRead: true })));
    try {
      await api("/api/student/notifications", { method: "PATCH", body: { all: true, isRead: true } });
      toast.success("All notifications marked as read");
      router.refresh();
    } catch (e) {
      setItems(prev);
      toast.error("Could not mark notifications as read", (e as Error).message);
    } finally {
      setMarkingAll(false);
    }
  };

  const markOne = async (n: StudentNotification) => {
    if (n.isRead) return;
    setBusyId(n.id);
    await markRead(n.id, true);
    setBusyId(null);
  };

  const types = useMemo(() => {
    const found = new Set(items.map((n) => n.type));
    return Array.from(found);
  }, [items]);

  const filtered = useMemo(
    () =>
      items
        .filter((n) => (tab === "all" ? true : !n.isRead) && (typeFilter === "ALL" || n.type === typeFilter))
        .slice()
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [items, tab, typeFilter],
  );

  return (
    <div>
      <div className="glass mb-5 flex flex-col gap-3 rounded-2xl p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.07] bg-white/[0.025] p-1">
          {(["all", "unread"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition",
                tab === t ? "bg-gradient-to-r from-violet-500 to-indigo-500 text-white shadow-lg shadow-violet-500/25" : "text-slate-400 hover:text-white",
              )}
            >
              {t === "all" ? "All notifications" : "Unread"}
              <span className={cn("rounded-md px-1.5 py-0.5 text-[10px] tabular", tab === t ? "bg-white/20 text-white" : "bg-white/[0.06] text-slate-500")}>
                {t === "all" ? items.length : unreadCount}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {types.length > 1 ? (
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="input-base !w-auto !py-2 text-[12.5px]" aria-label="Filter by notification type">
              <option value="ALL">All types</option>
              {types.map((t) => (
                <option key={t} value={t}>
                  {metaFor(t).label}
                </option>
              ))}
            </select>
          ) : null}
          <button onClick={() => void load()} disabled={refreshing} className="btn btn-ghost btn-sm">
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} /> Refresh
          </button>
          <button onClick={() => void markAllRead()} disabled={markingAll || unreadCount === 0} className="btn btn-primary btn-sm disabled:opacity-40">
            {markingAll ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <CheckCheck className="h-3.5 w-3.5" />}
            Mark all as read
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="glass rounded-3xl">
          <EmptyState
            icon={BellOff}
            title="No notifications yet"
            description="Deadline reminders, new feedback forms and announcements from your administrators will land here."
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass rounded-3xl">
          <EmptyState
            icon={Bell}
            title={tab === "unread" ? "You're all caught up" : "No notifications match this filter"}
            description={tab === "unread" ? "You have read every notification in your portal." : "Try switching back to all notifications or choosing a different type."}
            action={
              <button
                onClick={() => {
                  setTab("all");
                  setTypeFilter("ALL");
                }}
                className="btn btn-ghost"
              >
                Show all notifications
              </button>
            }
          />
        </div>
      ) : (
        <ul className="space-y-3">
          <AnimatePresence initial={false}>
            {filtered.map((n, i) => {
              const meta = metaFor(n.type);
              const Icon = meta.icon;
              const busy = busyId === n.id;
              return (
                <motion.li
                  key={n.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.28, delay: Math.min(i * 0.025, 0.2) }}
                  className={cn(
                    "glass gradient-ring relative overflow-hidden rounded-2xl p-4 transition sm:p-5",
                    !n.isRead && "border-violet-300/20",
                  )}
                >
                  {!n.isRead ? (
                    <span className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-violet-400 via-indigo-400 to-cyan-300 shadow-[0_0_16px_rgba(139,92,246,0.8)]" />
                  ) : null}
                  <div className="flex items-start gap-3.5">
                    <span className={cn("mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl border", meta.box)}>
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} /> {meta.label}
                        </span>
                        {!n.isRead ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/25 bg-violet-500/12 px-2 py-0.5 text-[10px] font-semibold text-violet-200">
                            <Sparkles className="h-2.5 w-2.5" /> New
                          </span>
                        ) : null}
                        <span className="ml-auto whitespace-nowrap text-[11px] text-slate-500" title={formatDateTime(n.createdAt)}>
                          {timeAgo(n.createdAt)}
                        </span>
                      </div>
                      <h3 className={cn("mt-2 text-[14.5px] leading-snug", n.isRead ? "font-medium text-slate-200" : "font-semibold text-white")}>{n.title}</h3>
                      <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-slate-400">{n.message}</p>
                      <div className="mt-3.5 flex flex-wrap items-center gap-2">
                        {n.link ? (
                          <Link
                            href={n.link}
                            onClick={() => {
                              if (!n.isRead) void markRead(n.id, false);
                            }}
                            className="btn btn-primary btn-sm"
                          >
                            Open feedback form <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : null}
                        {!n.isRead ? (
                          <button onClick={() => void markOne(n)} disabled={busy} className="btn btn-ghost btn-sm disabled:opacity-50">
                            {busy ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Check className="h-3.5 w-3.5" />}
                            Mark as read
                          </button>
                        ) : null}
                        <span className="text-[11px] text-slate-600">{formatDateTime(n.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}

      <p className="mt-6 flex items-start justify-center gap-2 text-center text-[11.5px] text-slate-600">
        <Bell className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Notifications are sent when new feedback forms are published for your course or batch, and when administrators share announcements.
      </p>
    </div>
  );
}
