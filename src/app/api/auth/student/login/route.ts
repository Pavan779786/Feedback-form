import { handler, readJson, ApiError, json } from "@/lib/api";
import { loginSchema } from "@/lib/validation";
import { prisma } from "@/lib/prisma";
import { signSession, setStudentCookie, verifyPassword, checkThrottle, recordFailure, clearFailures } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

export const POST = handler(async (req: Request) => {
  const body = await readJson(req);
  const { email, password } = loginSchema.parse(body);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const throttleKey = `student:${ip}:${email}`;
  const throttle = checkThrottle(throttleKey);
  if (throttle.blocked) {
    throw new ApiError(`Too many attempts. Try again in ${Math.ceil(throttle.retryAfter / 60)} minute(s).`, 429);
  }

  const student = await prisma.student.findUnique({ where: { email } });
  const valid = student ? await verifyPassword(password, student.passwordHash) : false;
  if (!student || !valid) {
    recordFailure(throttleKey);
    throw new ApiError("Invalid email or password.", 401);
  }
  if (!student.isActive) {
    throw new ApiError("Your student account is inactive. Please contact the administration.", 403);
  }
  clearFailures(throttleKey);

  const token = await signSession({ sub: student.id, role: "student", name: student.name, email: student.email });
  await setStudentCookie(token);
  await prisma.student.update({ where: { id: student.id }, data: { lastLoginAt: new Date() } });
  await logActivity({ type: "STUDENT", id: student.id, name: student.name }, "Signed in to student portal");
  return json({ ok: true, student: { id: student.id, name: student.name, email: student.email } });
});
