import { handler, readJson, json } from "@/lib/api";
import { requireStudentApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const GET = handler(async () => {
  const session = await requireStudentApi();
  const notifications = await prisma.notification.findMany({
    where: { studentId: session.sub },
    orderBy: { createdAt: "desc" },
    take: 60,
  });
  return json({
    notifications: notifications.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() })),
    unread: notifications.filter((n) => !n.isRead).length,
  });
});

export const PATCH = handler(async (req: Request) => {
  const session = await requireStudentApi();
  const body = await readJson(req);
  await prisma.notification.updateMany({
    where: {
      studentId: session.sub,
      ...(body?.all ? {} : { id: { in: Array.isArray(body?.ids) ? body.ids : body?.id ? [body.id] : [] } }),
    },
    data: { isRead: body?.isRead ?? true },
  });
  return json({ ok: true });
});
