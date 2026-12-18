import { handler, json } from "@/lib/api";
import { getStudentSession, clearStudentCookie } from "@/lib/auth";

export const POST = handler(async () => {
  await clearStudentCookie();
  return json({ ok: true });
});
