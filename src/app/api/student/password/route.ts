import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireStudentApi, hashPassword, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { passwordChangeSchema } from "@/lib/validation";
import { logActivity } from "@/lib/audit";

export const POST = handler(async (req: Request) => {
  const session = await requireStudentApi();
  const parsed = passwordChangeSchema.parse(await readJson(req));
  const student = await prisma.student.findUnique({ where: { id: session.sub }, select: { id: true, name: true, passwordHash: true } });
  if (!student) throw new ApiError("Student not found", 404);
  const valid = await verifyPassword(parsed.currentPassword, student.passwordHash);
  if (!valid) throw new ApiError("Your current password is incorrect", 422);
  await prisma.student.update({ where: { id: student.id }, data: { passwordHash: await hashPassword(parsed.newPassword) } });
  await logActivity({ type: "STUDENT", id: student.id, name: student.name }, "Changed account password", "Student", student.id);
  return json({ ok: true });
});
