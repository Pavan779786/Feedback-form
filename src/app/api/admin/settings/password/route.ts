import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi, hashPassword, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { passwordChangeSchema } from "@/lib/validation";
import { logActivity } from "@/lib/audit";

export const POST = handler(async (req: Request) => {
  const session = await requireAdminApi();
  const parsed = passwordChangeSchema.parse(await readJson(req));
  const admin = await prisma.admin.findUnique({ where: { id: session.sub } });
  if (!admin) throw new ApiError("Admin not found", 404);
  const valid = await verifyPassword(parsed.currentPassword, admin.passwordHash);
  if (!valid) throw new ApiError("Your current password is incorrect", 422);
  await prisma.admin.update({ where: { id: admin.id }, data: { passwordHash: await hashPassword(parsed.newPassword) } });
  await logActivity({ type: "ADMIN", id: admin.id, name: admin.name }, "Changed admin password");
  return json({ ok: true });
});
