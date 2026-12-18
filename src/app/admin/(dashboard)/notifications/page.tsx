import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  NotificationsClient,
  type AdminNotificationRow,
  type ContactRow,
  type SentRow,
} from "@/components/admin/notifications-client";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

type Tab = "inbox" | "compose" | "inquiries" | "sent";

export default async function AdminNotificationsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const sp = await searchParams;

  const [notifications, contacts, sent, courses, batches] = await Promise.all([
    prisma.notification.findMany({ where: { adminId: session.sub }, orderBy: { createdAt: "desc" }, take: 40 }),
    prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.activityLog.findMany({ where: { action: "Sent announcement" }, orderBy: { createdAt: "desc" }, take: 25 }),
    prisma.course.findMany({ select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    prisma.batch.findMany({ select: { id: true, name: true, courseId: true, course: { select: { code: true } } }, orderBy: { name: "asc" } }),
  ]);

  const initialNotifications: AdminNotificationRow[] = notifications.map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    type: n.type as AdminNotificationRow["type"],
    isRead: n.isRead,
    link: n.link,
    createdAt: n.createdAt.toISOString(),
  }));

  const initialContacts: ContactRow[] = contacts.map((c) => ({
    id: c.id,
    name: c.name,
    email: c.email,
    subject: c.subject,
    message: c.message,
    isRead: c.isRead,
    createdAt: c.createdAt.toISOString(),
  }));

  const initialSent: SentRow[] = sent.map((s) => ({
    id: s.id,
    createdAt: s.createdAt.toISOString(),
    actorName: s.actorName,
    meta: (s.meta ?? {}) as SentRow["meta"],
  }));

  const tab: Tab = sp.tab === "compose" || sp.tab === "inquiries" || sp.tab === "sent" ? sp.tab : "inbox";

  return (
    <NotificationsClient
      initialNotifications={initialNotifications}
      initialContacts={initialContacts}
      initialSent={initialSent}
      courses={courses}
      batches={batches.map((b) => ({ id: b.id, name: b.name, courseId: b.courseId, courseCode: b.course.code }))}
      initialTab={tab}
    />
  );
}
