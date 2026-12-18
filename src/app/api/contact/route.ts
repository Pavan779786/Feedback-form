import { handler, readJson, json, ApiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { contactSchema } from "@/lib/validation";
import { checkThrottle, recordFailure } from "@/lib/auth";

export const POST = handler(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `contact:${ip}`;
  const throttle = checkThrottle(key);
  if (throttle.blocked) throw new ApiError("Too many messages sent. Please try again later.", 429);
  recordFailure(key);

  const parsed = contactSchema.parse(await readJson(req));
  const message = await prisma.contactMessage.create({ data: parsed });
  const admins = await prisma.admin.findMany({ select: { id: true } });
  if (admins.length) {
    await prisma.notification.createMany({
      data: admins.map((a) => ({
        adminId: a.id,
        title: `New contact message from ${parsed.name}`,
        message: parsed.subject,
        type: "SYSTEM" as const,
      })),
    });
  }
  return json({ ok: true, id: message.id }, { status: 201 });
});
