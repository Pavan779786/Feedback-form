import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { composeNotificationSchema } from "@/lib/validation";
import { logActivity } from "@/lib/audit";

export const GET = handler(async () => {
  const session = await requireAdminApi();
  const [notifications, contacts, sent] = await Promise.all([
    prisma.notification.findMany({ where: { adminId: session.sub }, orderBy: { createdAt: "desc" }, take: 40 }),
    prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.activityLog.findMany({ where: { action: "Sent announcement" }, orderBy: { createdAt: "desc" }, take: 25 }),
  ]);
  return json({
    notifications: notifications.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() })),
    contacts: contacts.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })),
    sent: sent.map((s) => ({
      id: s.id,
      createdAt: s.createdAt.toISOString(),
      actorName: s.actorName,
      meta: (s.meta ?? {}) as { title?: string; message?: string; recipients?: number; audience?: string; type?: string },
    })),
  });
});

export const POST = handler(async (req: Request) => {
  const session = await requireAdminApi();
  const parsed = composeNotificationSchema.parse(await readJson(req));

  let recipients: string[] = [];
  let audienceLabel = "All active students";
  if (parsed.audience === "ALL") {
    recipients = (await prisma.student.findMany({ where: { isActive: true }, select: { id: true } })).map((s) => s.id);
  } else if (parsed.audience === "COURSE") {
    if (!parsed.courseId) throw new ApiError("Select a course", 422);
    const course = await prisma.course.findUnique({ where: { id: parsed.courseId }, select: { name: true, code: true } });
    if (!course) throw new ApiError("Course not found", 404);
    audienceLabel = `${course.code} · ${course.name}`;
    recipients = (await prisma.student.findMany({ where: { isActive: true, courseId: parsed.courseId }, select: { id: true } })).map((s) => s.id);
  } else {
    if (!parsed.batchId) throw new ApiError("Select a batch", 422);
    const batch = await prisma.batch.findUnique({ where: { id: parsed.batchId }, select: { name: true } });
    if (!batch) throw new ApiError("Batch not found", 404);
    audienceLabel = batch.name;
    recipients = (await prisma.student.findMany({ where: { isActive: true, batchId: parsed.batchId }, select: { id: true } })).map((s) => s.id);
  }
  if (!recipients.length) throw new ApiError("There are no active students in this audience", 422);

  await prisma.notification.createMany({
    data: recipients.map((studentId) => ({
      studentId,
      title: parsed.title,
      message: parsed.message,
      type: parsed.type ?? "ANNOUNCEMENT",
    })),
  });
  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Sent announcement", "Notification", undefined, {
    title: parsed.title,
    message: parsed.message,
    recipients: recipients.length,
    audience: audienceLabel,
    notificationType: parsed.type ?? "ANNOUNCEMENT",
  });
  return json({ ok: true, recipients: recipients.length });
});

export const PATCH = handler(async (req: Request) => {
  const session = await requireAdminApi();
  const body = await readJson(req);
  const kind = body?.kind === "contact" ? "contact" : "notification";
  if (kind === "contact") {
    await prisma.contactMessage.updateMany({
      where: {
        ...(body.all ? {} : { id: { in: Array.isArray(body.ids) ? body.ids : [] } }),
      },
      data: { isRead: body.isRead ?? true },
    });
    return json({ ok: true });
  }
  await prisma.notification.updateMany({
    where: {
      adminId: session.sub,
      ...(body.all ? {} : { id: { in: Array.isArray(body.ids) ? body.ids : [] } }),
    },
    data: { isRead: body.isRead ?? true },
  });
  return json({ ok: true });
});
