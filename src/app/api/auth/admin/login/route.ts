import { handler, readJson, ApiError, json } from "@/lib/api";
import { loginSchema } from "@/lib/validation";
import { prisma } from "@/lib/prisma";
import { signSession, setAdminCookie, verifyPassword, checkThrottle, recordFailure, clearFailures } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

export const POST = handler(async (req: Request) => {
  const body = await readJson(req);
  const { email, password } = loginSchema.parse(body);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const throttleKey = `admin:${ip}:${email}`;
  const throttle = checkThrottle(throttleKey);
  if (throttle.blocked) {
    throw new ApiError(`Too many attempts. Try again in ${Math.ceil(throttle.retryAfter / 60)} minute(s).`, 429);
  }

  const admin = await prisma.admin.findUnique({ where: { email } });
  const valid = admin ? await verifyPassword(password, admin.passwordHash) : false;
  if (!admin || !valid) {
    recordFailure(throttleKey);
    throw new ApiError("Invalid email or password.", 401);
  }
  clearFailures(throttleKey);

  const token = await signSession({
    sub: admin.id,
    role: "admin",
    name: admin.name,
    email: admin.email,
    adminRole: admin.role,
  });
  await setAdminCookie(token);
  await logActivity({ type: "ADMIN", id: admin.id, name: admin.name }, "Signed in to admin workspace");
  return json({ ok: true, admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role } });
});
