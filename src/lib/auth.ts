import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

export const ADMIN_COOKIE = "pp_admin_session";
export const STUDENT_COOKIE = "pp_student_session";
const SESSION_DAYS = 7;

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not configured");
  return new TextEncoder().encode(s);
}

export type AdminSession = {
  sub: string;
  role: "admin";
  name: string;
  email: string;
  adminRole: "SUPER_ADMIN" | "ADMIN";
};

export type StudentSession = {
  sub: string;
  role: "student";
  name: string;
  email: string;
};

export type Session = AdminSession | StudentSession;

export async function signSession(payload: Session) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

export async function verifySession(token: string | undefined | null): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (payload.role !== "admin" && payload.role !== "student") return null;
    return {
      sub: String(payload.sub),
      role: payload.role,
      name: String(payload.name ?? ""),
      email: String(payload.email ?? ""),
      ...(payload.role === "admin" ? { adminRole: (payload.adminRole as "SUPER_ADMIN" | "ADMIN") ?? "ADMIN" } : {}),
    } as Session;
  } catch {
    return null;
  }
}

export async function hashPassword(plain: string) {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string) {
  try {
    return await bcrypt.compare(plain, hash);
  } catch {
    return false;
  }
}

const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_DAYS * 24 * 60 * 60,
};

export async function setAdminCookie(token: string) {
  (await cookies()).set(ADMIN_COOKIE, token, cookieBase);
}
export async function setStudentCookie(token: string) {
  (await cookies()).set(STUDENT_COOKIE, token, cookieBase);
}
export async function clearAdminCookie() {
  (await cookies()).set(ADMIN_COOKIE, "", { ...cookieBase, maxAge: 0 });
}
export async function clearStudentCookie() {
  (await cookies()).set(STUDENT_COOKIE, "", { ...cookieBase, maxAge: 0 });
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  const session = await verifySession(token);
  if (!session || session.role !== "admin") return null;
  return session;
}

export async function getStudentSession(): Promise<StudentSession | null> {
  const token = (await cookies()).get(STUDENT_COOKIE)?.value;
  const session = await verifySession(token);
  if (!session || session.role !== "student") return null;
  return session;
}

/** Throws an error with status 401 unless a valid admin session exists. */
export async function requireAdminApi(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) {
    throw Object.assign(new Error("Unauthorized"), { status: 401 });
  }
  // make sure the admin still exists
  const exists = await prisma.admin.findUnique({ where: { id: session.sub }, select: { id: true } });
  if (!exists) throw Object.assign(new Error("Unauthorized"), { status: 401 });
  return session;
}

export async function requireStudentApi(activeOnly = true): Promise<StudentSession> {
  const session = await getStudentSession();
  if (!session) throw Object.assign(new Error("Unauthorized"), { status: 401 });
  const student = await prisma.student.findUnique({
    where: { id: session.sub },
    select: { id: true, isActive: true },
  });
  if (!student || (activeOnly && !student.isActive)) {
    throw Object.assign(new Error("Unauthorized"), { status: 401 });
  }
  return session;
}

/* --------------------------- simple login throttle -------------------------- */

type Attempt = { count: number; firstAt: number };
const attempts = new Map<string, Attempt>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 8;

export function checkThrottle(key: string) {
  const a = attempts.get(key);
  if (!a) return { blocked: false, retryAfter: 0 };
  if (Date.now() - a.firstAt > WINDOW_MS) {
    attempts.delete(key);
    return { blocked: false, retryAfter: 0 };
  }
  if (a.count >= MAX_ATTEMPTS) {
    return { blocked: true, retryAfter: Math.ceil((a.firstAt + WINDOW_MS - Date.now()) / 1000) };
  }
  return { blocked: false, retryAfter: 0 };
}

export function recordFailure(key: string) {
  const a = attempts.get(key);
  if (!a || Date.now() - a.firstAt > WINDOW_MS) {
    attempts.set(key, { count: 1, firstAt: Date.now() });
  } else {
    a.count += 1;
  }
}

export function clearFailures(key: string) {
  attempts.delete(key);
}
