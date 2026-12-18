import { handler, json } from "@/lib/api";
import { getAdminSession, clearAdminCookie } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

export const POST = handler(async () => {
  const session = await getAdminSession();
  if (session) await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Signed out of admin workspace");
  await clearAdminCookie();
  return json({ ok: true });
});
