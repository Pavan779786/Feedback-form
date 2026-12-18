import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Bell } from "lucide-react";
import { getStudentSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { StudentNotificationsClient, type StudentNotification } from "@/components/student/notifications-client";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function StudentNotificationsPage() {
  const session = await getStudentSession();
  if (!session) redirect("/login?next=/student/notifications");

  const rows = await prisma.notification.findMany({
    where: { studentId: session.sub },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const initial: StudentNotification[] = rows.map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    type: n.type,
    link: n.link,
    isRead: n.isRead,
    createdAt: n.createdAt.toISOString(),
  }));

  return (
    <div>
      <div className="mb-6">
        <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.035] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-violet-200/90">
          <Bell className="h-3 w-3" /> Inbox
        </span>
        <h2 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-[28px]">Notifications</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
          New feedback forms, deadline reminders and announcements from your administrators. Unread items are highlighted so nothing slips past you.
        </p>
      </div>
      <StudentNotificationsClient initial={initial} />
    </div>
  );
}
