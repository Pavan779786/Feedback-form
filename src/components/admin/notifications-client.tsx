"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AtSign,
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCheck,
  ChevronDown,
  Clock,
  Globe2,
  GraduationCap,
  Inbox,
  Layers,
  Loader2,
  Mail,
  MailOpen,
  Megaphone,
  MessageSquareText,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/shell";
import { Modal, ConfirmDialog } from "@/components/ui/overlays";
import { EmptyState, Pill, TableSkeleton } from "@/components/ui/misc";
import { AnimatedCounter } from "@/components/ui/effects";
import { useToast } from "@/components/providers/toast-provider";
import { api } from "@/lib/client";
import { cn, formatDateTime, timeAgo } from "@/lib/utils";

type NotifType = "FORM" | "DEADLINE" | "ANNOUNCEMENT" | "SYSTEM";

export type AdminNotificationRow = {
  id: string;
  title: string;
  message: string;
  type: NotifType;
  isRead: boolean;
  link: string | null;
  createdAt: string;
};

export type ContactRow = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
};

export type SentRow = {
  id: string;
  createdAt: string;
  actorName: string;
  meta: { title?: string; message?: string; recipients?: number; audience?: string; notificationType?: string };
};

type CourseOpt = { id: string; name: string; code: string };
type BatchOpt = { id: string; name: string; courseId: string; courseCode?: string };
type ListPayload = { notifications: AdminNotificationRow[]; contacts: ContactRow[]; sent: SentRow[] };

type Tab = "inbox" | "compose" | "inquiries" | "sent";

const NOTIF_META: Record<NotifType, { label: string; icon: typeof Bell; tone: string; ring: string }> = {
  DEADLINE: { label: "Deadline", icon: Clock, tone: "border-amber-400/25 bg-amber-500/10 text-amber-200", ring: "bg-amber-400" },
  FORM: { label: "New form", icon: Sparkles, tone: "border-violet-400/25 bg-violet-500/10 text-violet-200", ring: "bg-violet-400" },
  ANNOUNCEMENT: { label: "Announcement", icon: Megaphone, tone: "border-cyan-400/25 bg-cyan-500/10 text-cyan-200", ring: "bg-cyan-400" },
  SYSTEM: { label: "System", icon: Bell, tone: "border-slate-400/20 bg-slate-500/10 text-slate-300", ring: "bg-slate-400" },
};

const COMPOSE_TYPES: { value: "ANNOUNCEMENT" | "DEADLINE" | "SYSTEM"; label: string; hint: string }[] = [
  { value: "ANNOUNCEMENT", label: "Announcement", hint: "General news shown in the student's notification centre" },
  { value: "DEADLINE", label: "Deadline reminder", hint: "Nudge students to complete feedback before a cut-off" },
  { value: "SYSTEM", label: "System notice", hint: "Account or platform-level information" },
];

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

function avatarTone(seed: string) {
  const tones = [
    "from-violet-500/50 to-indigo-500/40",
    "from-cyan-500/50 to-sky-500/40",
    "from-emerald-500/50 to-teal-500/40",
    "from-amber-500/50 to-orange-500/40",
    "from-rose-500/50 to-pink-500/40",
    "from-fuchsia-500/50 to-purple-500/40",
  ];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return tones[h % tones.length];
}

/* ============================== Compose ================================== */

function ComposePanel({
  courses,
  batches,
  onSent,
  onPreviewCount,
}: {
  courses: CourseOpt[];
  batches: BatchOpt[];
  onSent: () => Promise<void> | void;
  onPreviewCount: (n: number | null) => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState<"ALL" | "COURSE" | "BATCH">("ALL");
  const [courseId, setCourseId] = useState("");
  const [batchId, setBatchId] = useState("");
  const [type, setType] = useState<"ANNOUNCEMENT" | "DEADLINE" | "SYSTEM">("ANNOUNCEMENT");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSent, setLastSent] = useState<{ title: string; recipients: number; audience: string } | null>(null);

  const courseBatches = useMemo(() => batches.filter((b) => b.courseId === courseId), [batches, courseId]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLastSent(null);
    if (title.trim().length < 3) return setError("Give your announcement a title (at least 3 characters).");
    if (message.trim().length < 3) return setError("Write a short message for students.");
    if (audience === "COURSE" && !courseId) return setError("Choose which course should receive this announcement.");
    if (audience === "BATCH" && !batchId) return setError("Choose which batch should receive this announcement.");
    setSending(true);
    try {
      const res = await api<{ ok: boolean; recipients: number }>("/api/admin/notifications", {
        method: "POST",
        body: {
          title: title.trim(),
          message: message.trim(),
          audience,
          ...(audience === "COURSE" ? { courseId } : {}),
          ...(audience === "BATCH" ? { batchId } : {}),
          type,
        },
      });
      const audienceLabel =
        audience === "ALL"
          ? "All active students"
          : audience === "COURSE"
            ? courses.find((c) => c.id === courseId)?.name ?? "Course"
            : batches.find((b) => b.id === batchId)?.name ?? "Batch";
      setLastSent({ title: title.trim(), recipients: res.recipients, audience: audienceLabel });
      toast.success(
        "Announcement delivered",
        `Sent to ${res.recipients} student${res.recipients === 1 ? "" : "s"} · ${audienceLabel}.`,
      );
      setTitle("");
      setMessage("");
      await onSent();
    } catch (err) {
      const msg = (err as Error).message || "Could not send the announcement.";
      setError(msg);
      toast.error("Announcement not sent", msg);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <form onSubmit={submit} noValidate className="glass gradient-ring overflow-hidden rounded-3xl">
        <div className="relative h-1.5 w-full bg-gradient-to-r from-cyan-500 via-violet-500 to-indigo-500" />
        <div className="space-y-5 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-cyan-300/25 bg-cyan-500/10 text-cyan-200">
              <Megaphone className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-[16px] font-semibold tracking-tight text-white">New announcement</h2>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-400">
                Broadcast a message straight to students&apos; notification centre. It appears instantly, alongside deadline and form alerts.
              </p>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="label !mb-0">Audience</span>
              <span className="text-[11px] text-slate-500">Only active students receive announcements</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {(
                [
                  { key: "ALL" as const, label: "All students", desc: "Everyone with an active account", icon: Globe2 },
                  { key: "COURSE" as const, label: "By course", desc: "Students enrolled in one course", icon: GraduationCap },
                  { key: "BATCH" as const, label: "By batch", desc: "Students assigned to one batch", icon: Layers },
                ]
              ).map((opt) => {
                const active = audience === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setAudience(opt.key);
                      setError(null);
                      if (opt.key === "COURSE") setBatchId("");
                      if (opt.key === "BATCH" && courseId) {
                        // keep course filter to narrow batch list
                      }
                    }}
                    className={cn(
                      "rounded-2xl border p-3 text-left transition-all duration-200",
                      active
                        ? "border-violet-300/50 bg-violet-500/[0.10] shadow-[0_14px_36px_-22px_rgba(139,92,246,0.8)]"
                        : "border-white/[0.08] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.035]",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <opt.icon className={cn("h-4 w-4", active ? "text-violet-200" : "text-slate-400")} />
                      {active ? (
                        <span className="grid h-4.5 w-4.5 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-500 text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      ) : null}
                    </div>
                    <p className={cn("mt-2 text-[12.5px] font-semibold", active ? "text-white" : "text-slate-200")}>{opt.label}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence initial={false}>
            {audience !== "ALL" ? (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="grid gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cmp-course" className="label">
                      Course {audience === "BATCH" ? <span className="text-slate-600">(narrows batches)</span> : null}
                    </label>
                    <select
                      id="cmp-course"
                      value={courseId}
                      onChange={(e) => {
                        setCourseId(e.target.value);
                        setBatchId("");
                        setError(null);
                      }}
                      className="input-base cursor-pointer !py-2.5 text-[13px]"
                    >
                      <option value="">{audience === "BATCH" ? "All courses" : "Select a course..."}</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>{c.code} · {c.name}</option>
                      ))}
                    </select>
                  </div>
                  {audience === "BATCH" ? (
                    <div>
                      <label htmlFor="cmp-batch" className="label">Batch</label>
                      <select
                        id="cmp-batch"
                        value={batchId}
                        onChange={(e) => {
                          setBatchId(e.target.value);
                          setError(null);
                        }}
                        className="input-base cursor-pointer !py-2.5 text-[13px]"
                      >
                        <option value="">Select a batch...</option>
                        {courseBatches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}{b.courseCode ? ` · ${b.courseCode}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <div>
            <label htmlFor="cmp-title" className="label">Title</label>
            <input
              id="cmp-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError(null);
              }}
              className="input-base"
              placeholder="e.g. Mid-semester feedback closes Friday"
              maxLength={140}
              autoComplete="off"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-end justify-between">
              <label htmlFor="cmp-message" className="label !mb-0">Message</label>
              <span className={cn("text-[11px] tabular", message.length > 1100 ? "text-amber-300" : "text-slate-500")}>{message.length} / 1200</span>
            </div>
            <textarea
              id="cmp-message"
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                setError(null);
              }}
              rows={5}
              className="input-base resize-y leading-relaxed"
              placeholder="Write a clear, friendly message. Tell students what to do and by when..."
              maxLength={1200}
            />
          </div>

          <div>
            <label htmlFor="cmp-type" className="label">Notification style</label>
            <select
              id="cmp-type"
              value={type}
              onChange={(e) => setType(e.target.value as typeof type)}
              className="input-base cursor-pointer !py-2.5 text-[13px]"
            >
              {COMPOSE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label} — {t.hint}</option>
              ))}
            </select>
          </div>

          {error ? (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
              <X className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 border-t border-white/[0.06] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-1.5 text-[11.5px] text-slate-500">
              <CheckCheck className="h-3.5 w-3.5 text-emerald-300/80" /> Recorded in the activity log and sent list
            </p>
            <button type="submit" disabled={sending} className="btn btn-primary px-5 py-2.5 text-[13px]">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {sending ? "Sending..." : "Send announcement"}
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-4">
        <div className="glass overflow-hidden rounded-3xl">
          <div className="flex items-center gap-2 border-b border-white/[0.06] px-5 py-3.5">
            <Sparkles className="h-4 w-4 text-violet-300" />
            <h3 className="font-display text-[13.5px] font-semibold text-white">Live preview</h3>
            <Pill tone="default" className="ml-auto">Student view</Pill>
          </div>
          <div className="p-4">
            <div className="rounded-2xl border border-white/[0.07] bg-[#0b1020]/80 p-4">
              <div className="flex items-start gap-3">
                <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl border", NOTIF_META[type].tone)}>
                  {type === "DEADLINE" ? <Clock className="h-4 w-4" /> : type === "SYSTEM" ? <Bell className="h-4 w-4" /> : <Megaphone className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className={cn("truncate text-[13px] font-semibold", title.trim() ? "text-white" : "text-slate-600")}>
                      {title.trim() || "Your title appears here"}
                    </p>
                    <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", NOTIF_META[type].ring)} />
                  </div>
                  <p className={cn("mt-1 whitespace-pre-line break-words text-[12px] leading-relaxed", message.trim() ? "text-slate-300" : "text-slate-600")}>
                    {message.trim() || "Your message will preview here as students will see it in their notification centre."}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
                    <span className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-medium text-slate-400">
                      {COMPOSE_TYPES.find((t) => t.value === type)?.label}
                    </span>
                    <span>Just now</span>
                    {audience !== "ALL" ? (
                      <span className="inline-flex items-center gap-1">
                        {audience === "COURSE" ? <GraduationCap className="h-3 w-3" /> : <Layers className="h-3 w-3" />}
                        {audience === "COURSE"
                          ? courses.find((c) => c.id === courseId)?.code ?? "Course"
                          : batches.find((b) => b.id === batchId)?.name ?? "Batch"}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1"><Globe2 className="h-3 w-3" /> All students</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <AnimatePresence>
          {lastSent ? (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8 }}
              className="rounded-3xl border border-emerald-400/25 bg-emerald-500/[0.08] p-4"
            >
              <p className="flex items-center gap-2 text-[12.5px] font-semibold text-emerald-200">
                <CheckCheck className="h-4 w-4" /> Delivered to {lastSent.recipients} student{lastSent.recipients === 1 ? "" : "s"}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-emerald-100/70">
                &ldquo;{lastSent.title}&rdquo; · {lastSent.audience}
              </p>
              <button
                type="button"
                onClick={() => {
                  onPreviewCount(lastSent.recipients);
                  setLastSent(null);
                }}
                className="mt-2.5 text-[11.5px] font-semibold text-emerald-200 underline-offset-2 hover:underline"
              >
                Dismiss
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <div className="rounded-3xl border border-white/[0.07] bg-white/[0.02] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Good to know</p>
          <ul className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-slate-400">
            <li>• Announcements are stored per student and appear in <span className="text-slate-200">Notifications</span> with an unread dot.</li>
            <li>• Deactivated students are skipped automatically.</li>
            <li>• Need a reminder tied to a form? Publish or re-open a form from <Link href="/admin/feedback" className="text-violet-300 hover:text-violet-200">Feedback Forms</Link>.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

/* =============================== Main ==================================== */

export function NotificationsClient({
  initialNotifications,
  initialContacts,
  initialSent,
  courses,
  batches,
  initialTab = "inbox",
}: {
  initialNotifications: AdminNotificationRow[];
  initialContacts: ContactRow[];
  initialSent: SentRow[];
  courses: CourseOpt[];
  batches: BatchOpt[];
  initialTab?: Tab;
}) {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [notifications, setNotifications] = useState(initialNotifications);
  const [contacts, setContacts] = useState(initialContacts);
  const [sent, setSent] = useState(initialSent);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [contactQuery, setContactQuery] = useState("");
  const [contactFilter, setContactFilter] = useState<"all" | "unread" | "read">("all");
  const [inboxFilter, setInboxFilter] = useState<"all" | "unread">("all");
  const [openContact, setOpenContact] = useState<ContactRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContactRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const reload = useCallback(async (spin = true) => {
    if (spin) setRefreshing(true);
    try {
      const res = await api<ListPayload>("/api/admin/notifications");
      setNotifications(res.notifications);
      setContacts(res.contacts);
      setSent(res.sent);
    } catch (e) {
      toast.error("Could not refresh notifications", (e as Error).message);
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, [toast]);

  const markBusy = (id: string, busy: boolean) => {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const toggleNotification = async (n: AdminNotificationRow) => {
    if (busyIds.has(n.id)) return;
    markBusy(n.id, true);
    const nextRead = !n.isRead;
    setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: nextRead } : x)));
    try {
      await api("/api/admin/notifications", { method: "PATCH", body: { ids: [n.id], isRead: nextRead } });
    } catch (e) {
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: !nextRead } : x)));
      toast.error("Could not update notification", (e as Error).message);
    } finally {
      markBusy(n.id, false);
    }
  };

  const markAllNotifications = async (isRead: boolean) => {
    setRefreshing(true);
    try {
      await api("/api/admin/notifications", { method: "PATCH", body: { all: true, isRead } });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead })));
      toast.success(isRead ? "Inbox cleared" : "All alerts marked unread", isRead ? "Every admin alert is marked as read." : "Every admin alert is marked as unread.");
    } catch (e) {
      toast.error("Could not update notifications", (e as Error).message);
    } finally {
      setRefreshing(false);
    }
  };

  const setContactRead = async (c: ContactRow, isRead: boolean) => {
    setContacts((prev) => prev.map((x) => (x.id === c.id ? { ...x, isRead } : x)));
    try {
      await api(`/api/admin/contact-messages/${c.id}`, { method: "PATCH", body: { isRead } });
    } catch (e) {
      setContacts((prev) => prev.map((x) => (x.id === c.id ? { ...x, isRead: !isRead } : x)));
      toast.error("Could not update inquiry", (e as Error).message);
    }
  };

  const markAllContacts = async (isRead: boolean) => {
    setRefreshing(true);
    try {
      await api("/api/admin/notifications", { method: "PATCH", body: { all: true, isRead, kind: "contact" } });
      setContacts((prev) => prev.map((c) => ({ ...c, isRead })));
      toast.success(isRead ? "All inquiries marked read" : "All inquiries marked unread");
    } catch (e) {
      toast.error("Could not update inquiries", (e as Error).message);
    } finally {
      setRefreshing(false);
    }
  };

  const confirmDeleteContact = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/api/admin/contact-messages/${deleteTarget.id}`, { method: "DELETE" });
      setContacts((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      toast.success("Inquiry deleted", `The message from ${deleteTarget.name} was removed.`);
      if (openContact?.id === deleteTarget.id) setOpenContact(null);
      setDeleteTarget(null);
    } catch (e) {
      toast.error("Could not delete inquiry", (e as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  const unreadAdmin = notifications.filter((n) => !n.isRead).length;
  const unreadContacts = contacts.filter((c) => !c.isRead).length;
  const totalRecipients = sent.reduce((a, s) => a + (s.meta.recipients ?? 0), 0);

  const filteredNotifications = useMemo(
    () => (inboxFilter === "unread" ? notifications.filter((n) => !n.isRead) : notifications),
    [notifications, inboxFilter],
  );

  const filteredContacts = useMemo(() => {
    const q = contactQuery.trim().toLowerCase();
    return contacts.filter((c) => {
      const matchQ = !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.subject.toLowerCase().includes(q) || c.message.toLowerCase().includes(q);
      const matchF = contactFilter === "all" || (contactFilter === "unread" ? !c.isRead : c.isRead);
      return matchQ && matchF;
    });
  }, [contacts, contactQuery, contactFilter]);

  const stats = [
    { label: "Unread alerts", value: unreadAdmin, hint: `${notifications.length} total in your inbox`, icon: BellRing, tone: "border-violet-300/20 bg-violet-500/10 text-violet-200" },
    { label: "New inquiries", value: unreadContacts, hint: `${contacts.length} contact message${contacts.length === 1 ? "" : "s"} received`, icon: Inbox, tone: "border-cyan-300/20 bg-cyan-500/10 text-cyan-200" },
    { label: "Announcements sent", value: sent.length, hint: "Across all audiences", icon: Megaphone, tone: "border-emerald-300/20 bg-emerald-500/10 text-emerald-200" },
    { label: "Students reached", value: totalRecipients, hint: "Total announcement deliveries", icon: Users, tone: "border-amber-300/20 bg-amber-500/10 text-amber-200" },
  ];

  const TABS: { key: Tab; label: string; icon: typeof Bell; badge?: number }[] = [
    { key: "inbox", label: "Alerts", icon: Bell, badge: unreadAdmin || undefined },
    { key: "compose", label: "Compose", icon: Megaphone },
    { key: "inquiries", label: "Contact inquiries", icon: MessageSquareText, badge: unreadContacts || undefined },
    { key: "sent", label: "Sent", icon: Send },
  ];

  return (
    <div>
      <AdminPageHeader
        eyebrow="Engagement"
        icon={Bell}
        title="Notifications"
        description="Stay on top of system alerts and contact inquiries, and send announcements to all students, a course or a specific batch. Everything lands in the student notification centre instantly."
        actions={
          <button onClick={() => void reload(true)} disabled={refreshing} className="btn btn-ghost btn-sm">
            <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} /> Refresh
          </button>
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

      {/* Tabs */}
      <div className="mb-5 flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-1.5">
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              aria-pressed={active}
              className={cn(
                "relative inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-[12.5px] font-semibold transition",
                active ? "bg-gradient-to-r from-violet-500 to-indigo-500 text-white shadow-lg shadow-violet-500/25" : "text-slate-400 hover:bg-white/[0.04] hover:text-white",
              )}
            >
              <t.icon className="h-4 w-4" /> {t.label}
              {t.badge ? (
                <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular", active ? "bg-white/25 text-white" : "bg-rose-500/20 text-rose-200")}>
                  {t.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {tab === "inbox" ? (
          <motion.section key="inbox" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
            <div className="glass overflow-hidden rounded-3xl">
              <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-1 rounded-xl border border-white/[0.07] bg-white/[0.025] p-1">
                  {(
                    [
                      { key: "all" as const, label: `All (${notifications.length})` },
                      { key: "unread" as const, label: `Unread (${unreadAdmin})` },
                    ]
                  ).map((f) => (
                    <button
                      key={f.key}
                      onClick={() => setInboxFilter(f.key)}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-[12px] font-semibold transition",
                        inboxFilter === f.key ? "bg-white/[0.09] text-white" : "text-slate-400 hover:text-white",
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => void markAllNotifications(true)} disabled={unreadAdmin === 0} className="btn btn-ghost btn-sm disabled:opacity-40">
                    <MailOpen className="h-3.5 w-3.5" /> Mark all read
                  </button>
                  <button onClick={() => void markAllNotifications(false)} disabled={notifications.length === 0 || unreadAdmin === notifications.length} className="btn btn-ghost btn-sm disabled:opacity-40">
                    <Mail className="h-3.5 w-3.5" /> Mark all unread
                  </button>
                </div>
              </div>

              {loading ? (
                <TableSkeleton rows={4} cols={3} />
              ) : filteredNotifications.length === 0 ? (
                <EmptyState
                  icon={unreadAdmin === 0 && inboxFilter === "unread" ? BellOff : Bell}
                  title={inboxFilter === "unread" ? "You're all caught up" : "No alerts yet"}
                  description={
                    inboxFilter === "unread"
                      ? "Every system alert has been read. New alerts about deadlines, forms and inquiries will appear here."
                      : "System alerts about new contact inquiries, closing deadlines and weekly digests will show up here."
                  }
                  action={
                    inboxFilter === "unread" && notifications.length > 0 ? (
                      <button onClick={() => setInboxFilter("all")} className="btn btn-ghost btn-sm">View all alerts</button>
                    ) : undefined
                  }
                />
              ) : (
                <ul className="divide-y divide-white/[0.05]">
                  <AnimatePresence initial={false}>
                    {filteredNotifications.map((n) => {
                      const meta = NOTIF_META[n.type] ?? NOTIF_META.SYSTEM;
                      return (
                        <motion.li
                          key={n.id}
                          layout
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: -10 }}
                          transition={{ duration: 0.18 }}
                          className={cn("group relative flex items-start gap-3.5 px-4 py-4 transition sm:px-5", n.isRead ? "bg-transparent" : "bg-violet-500/[0.035]")}
                        >
                          {!n.isRead ? <span className="absolute left-0 top-0 h-full w-[3px] bg-gradient-to-b from-violet-400 to-cyan-400" /> : null}
                          <span className={cn("mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-2xl border", meta.tone)}>
                            <meta.icon className="h-4.5 w-4.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className={cn("text-[13px] leading-snug", n.isRead ? "font-medium text-slate-300" : "font-semibold text-white")}>{n.title}</p>
                              <span className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{meta.label}</span>
                              {!n.isRead ? <span className="h-1.5 w-1.5 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.9)]" /> : null}
                            </div>
                            <p className="mt-1 whitespace-pre-line break-words text-[12.5px] leading-relaxed text-slate-400">{n.message}</p>
                            <p className="mt-1.5 text-[11px] text-slate-500" title={formatDateTime(n.createdAt)}>{timeAgo(n.createdAt)}</p>
                          </div>
                          <button
                            onClick={() => void toggleNotification(n)}
                            disabled={busyIds.has(n.id)}
                            className="shrink-0 rounded-lg border border-white/[0.08] bg-white/[0.03] p-2 text-slate-400 transition hover:border-violet-300/35 hover:bg-violet-500/10 hover:text-violet-200 disabled:opacity-50"
                            title={n.isRead ? "Mark as unread" : "Mark as read"}
                            aria-label={n.isRead ? `Mark ${n.title} as unread` : `Mark ${n.title} as read`}
                          >
                            {n.isRead ? <Mail className="h-3.5 w-3.5" /> : <MailOpen className="h-3.5 w-3.5" />}
                          </button>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
              )}
            </div>
          </motion.section>
        ) : null}

        {tab === "compose" ? (
          <motion.section key="compose" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
            <ComposePanel
              courses={courses}
              batches={batches}
              onSent={() => reload(false)}
              onPreviewCount={(n) => {
                if (n !== null) {
                  setTab("sent");
                }
              }}
            />
          </motion.section>
        ) : null}

        {tab === "inquiries" ? (
          <motion.section key="inquiries" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
            <div className="glass overflow-hidden rounded-3xl">
              <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 xl:flex-row xl:items-center xl:justify-between">
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <div className="relative min-w-[200px] flex-1 xl:max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      value={contactQuery}
                      onChange={(e) => setContactQuery(e.target.value)}
                      placeholder="Search name, email, subject or message..."
                      className="input-base !py-2 pl-9 text-[13px]"
                      aria-label="Search inquiries"
                    />
                    {contactQuery ? (
                      <button onClick={() => setContactQuery("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white" aria-label="Clear search">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1 rounded-xl border border-white/[0.07] bg-white/[0.025] p-1">
                    {(
                      [
                        { key: "all" as const, label: "All" },
                        { key: "unread" as const, label: "Unread" },
                        { key: "read" as const, label: "Read" },
                      ]
                    ).map((f) => (
                      <button
                        key={f.key}
                        onClick={() => setContactFilter(f.key)}
                        className={cn(
                          "rounded-lg px-3 py-1.5 text-[12px] font-semibold transition",
                          contactFilter === f.key ? "bg-gradient-to-r from-cyan-500 to-sky-500 text-white shadow-lg shadow-cyan-500/20" : "text-slate-400 hover:text-white",
                        )}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => void markAllContacts(true)} disabled={unreadContacts === 0} className="btn btn-ghost btn-sm disabled:opacity-40">
                    <MailOpen className="h-3.5 w-3.5" /> Mark all read
                  </button>
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11.5px] font-medium text-slate-300">
                    {filteredContacts.length} of {contacts.length}
                  </span>
                </div>
              </div>

              {loading ? (
                <TableSkeleton rows={4} cols={3} />
              ) : filteredContacts.length === 0 ? (
                <EmptyState
                  icon={contacts.length === 0 ? Inbox : Search}
                  title={contacts.length === 0 ? "No inquiries yet" : "No inquiries match your search"}
                  description={
                    contacts.length === 0
                      ? "Messages sent through the contact form on the landing page land here. Reply by email straight from the inquiry."
                      : "Try a different keyword or switch the read filter."
                  }
                  action={
                    contacts.length > 0 ? (
                      <button
                        onClick={() => {
                          setContactQuery("");
                          setContactFilter("all");
                        }}
                        className="btn btn-ghost btn-sm"
                      >
                        Clear filters
                      </button>
                    ) : (
                      <Link href="/#contact" className="btn btn-ghost btn-sm">
                        <Globe2 className="h-3.5 w-3.5" /> View contact page
                      </Link>
                    )
                  }
                />
              ) : (
                <ul className="divide-y divide-white/[0.05]">
                  <AnimatePresence initial={false}>
                    {filteredContacts.map((c) => (
                      <motion.li
                        key={c.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.18 }}
                        className={cn("group relative flex items-start gap-3.5 px-4 py-4 transition sm:px-5", !c.isRead && "bg-cyan-500/[0.03]")}
                      >
                        {!c.isRead ? <span className="absolute left-0 top-0 h-full w-[3px] bg-gradient-to-b from-cyan-400 to-sky-400" /> : null}
                        <span className={cn("mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-[12px] font-bold text-white", avatarTone(c.email))}>
                          {initials(c.name)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <p className={cn("text-[13px] leading-snug", c.isRead ? "font-medium text-slate-200" : "font-semibold text-white")}>{c.name}</p>
                            <span className="inline-flex items-center gap-1 text-[11.5px] text-slate-500"><AtSign className="h-3 w-3" />{c.email}</span>
                            {!c.isRead ? <span className="rounded-full border border-cyan-400/25 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">New</span> : null}
                          </div>
                          <p className="mt-1 text-[12.5px] font-medium text-slate-200">{c.subject}</p>
                          <p className="mt-1 line-clamp-2 whitespace-pre-line break-words text-[12.5px] leading-relaxed text-slate-400">{c.message}</p>
                          <p className="mt-1.5 text-[11px] text-slate-500" title={formatDateTime(c.createdAt)}>{timeAgo(c.createdAt)}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            onClick={() => {
                              setOpenContact(c);
                              if (!c.isRead) void setContactRead(c, true);
                            }}
                            className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2 text-slate-400 transition hover:border-cyan-300/35 hover:bg-cyan-500/10 hover:text-cyan-200"
                            title="Open inquiry"
                            aria-label={`Open inquiry from ${c.name}`}
                          >
                            <MailOpen className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => void setContactRead(c, !c.isRead)}
                            className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2 text-slate-400 transition hover:border-violet-300/35 hover:bg-violet-500/10 hover:text-violet-200"
                            title={c.isRead ? "Mark as unread" : "Mark as read"}
                            aria-label={c.isRead ? `Mark inquiry from ${c.name} as unread` : `Mark inquiry from ${c.name} as read`}
                          >
                            {c.isRead ? <Mail className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            onClick={() => setDeleteTarget(c)}
                            className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2 text-slate-400 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-200"
                            title="Delete inquiry"
                            aria-label={`Delete inquiry from ${c.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </div>
          </motion.section>
        ) : null}

        {tab === "sent" ? (
          <motion.section key="sent" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
            <div className="glass overflow-hidden rounded-3xl">
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] p-4 sm:px-5">
                <div>
                  <h2 className="font-display text-[14.5px] font-semibold text-white">Sent announcements</h2>
                  <p className="mt-0.5 text-[12px] text-slate-500">Every broadcast sent from this workspace, newest first.</p>
                </div>
                <button
                  onClick={() => setTab("compose")}
                  className="btn btn-primary btn-sm"
                >
                  <Megaphone className="h-3.5 w-3.5" /> New announcement
                </button>
              </div>
              {loading ? (
                <TableSkeleton rows={3} cols={3} />
              ) : sent.length === 0 ? (
                <EmptyState
                  icon={Send}
                  title="No announcements sent yet"
                  description="Compose an announcement for all students, a course or a batch. Sent items are archived here with recipient counts."
                  action={
                    <button onClick={() => setTab("compose")} className="btn btn-primary btn-sm">
                      <Megaphone className="h-4 w-4" /> Compose announcement
                    </button>
                  }
                />
              ) : (
                <ul className="divide-y divide-white/[0.05]">
                  {sent.map((s) => {
                    const type = s.meta.notificationType ?? "ANNOUNCEMENT";
                    const tone =
                      type === "DEADLINE"
                        ? "border-amber-400/25 bg-amber-500/10 text-amber-200"
                        : type === "SYSTEM"
                          ? "border-slate-400/20 bg-slate-500/10 text-slate-300"
                          : "border-cyan-400/25 bg-cyan-500/10 text-cyan-200";
                    const Icon = type === "DEADLINE" ? Clock : type === "SYSTEM" ? Bell : Megaphone;
                    return (
                      <li key={s.id} className="flex items-start gap-3.5 px-4 py-4 sm:px-5">
                        <span className={cn("mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-2xl border", tone)}>
                          <Icon className="h-4.5 w-4.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[13px] font-semibold text-white">{s.meta.title || "Untitled announcement"}</p>
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-200">
                              <Users className="h-3 w-3" /> {s.meta.recipients ?? 0} recipient{(s.meta.recipients ?? 0) === 1 ? "" : "s"}
                            </span>
                          </div>
                          <p className="mt-1 whitespace-pre-line break-words text-[12.5px] leading-relaxed text-slate-400">{s.meta.message}</p>
                          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                            <span className="inline-flex items-center gap-1"><UserRound className="h-3 w-3" /> {s.actorName}</span>
                            {s.meta.audience ? <span className="inline-flex items-center gap-1"><Globe2 className="h-3 w-3" /> {s.meta.audience}</span> : null}
                            <span title={formatDateTime(s.createdAt)}>{timeAgo(s.createdAt)}</span>
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </motion.section>
        ) : null}
      </AnimatePresence>

      {/* Contact detail modal */}
      <Modal
        open={!!openContact}
        onClose={() => setOpenContact(null)}
        title={openContact ? openContact.subject : "Inquiry"}
        description={openContact ? `${openContact.name} · ${openContact.email}` : undefined}
        size="md"
        accent="#22d3ee"
        footer={
          openContact ? (
            <>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  setDeleteTarget(openContact);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
              <span className="flex-1" />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  void setContactRead(openContact, !openContact.isRead);
                  setOpenContact({ ...openContact, isRead: !openContact.isRead });
                }}
              >
                {openContact.isRead ? <Mail className="h-3.5 w-3.5" /> : <MailOpen className="h-3.5 w-3.5" />}
                {openContact.isRead ? "Mark unread" : "Mark read"}
              </button>
              <a href={`mailto:${openContact.email}?subject=${encodeURIComponent(`Re: ${openContact.subject}`)}`} className="btn btn-primary btn-sm">
                <Send className="h-3.5 w-3.5" /> Reply by email
              </a>
            </>
          ) : null
        }
      >
        {openContact ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-[14px] font-bold text-white", avatarTone(openContact.email))}>
                {initials(openContact.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold text-white">{openContact.name}</p>
                <p className="truncate text-[12px] text-slate-400">{openContact.email}</p>
              </div>
              <span className="ml-auto shrink-0 text-[11px] text-slate-500">{formatDateTime(openContact.createdAt)}</span>
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
              <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">Message</p>
              <p className="whitespace-pre-line break-words text-[13px] leading-relaxed text-slate-200">{openContact.message}</p>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={confirmDeleteContact}
        loading={deleting}
        title="Delete this inquiry?"
        description={deleteTarget ? `The message "${deleteTarget.subject}" from ${deleteTarget.name} (${deleteTarget.email}) will be permanently removed. This cannot be undone.` : undefined}
        confirmLabel="Delete inquiry"
      />
    </div>
  );
}
