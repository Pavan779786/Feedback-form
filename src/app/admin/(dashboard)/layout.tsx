import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminShell } from "@/components/admin/shell";

export const dynamic = "force-dynamic";

export default async function AdminDashboardLayout({ children }: { children: ReactNode }) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const admin = await prisma.admin.findUnique({
    where: { id: session.sub },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!admin) redirect("/admin/login");
  const unread = await prisma.notification.count({ where: { adminId: admin.id, isRead: false } });
  return (
    <AdminShell admin={{ name: admin.name, email: admin.email, role: admin.role }} unread={unread}>
      {children}
    </AdminShell>
  );
}
