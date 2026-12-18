import { handler, readJson, json } from "@/lib/api";
import { requireStudentApi } from "@/lib/auth";
import { submitSchema } from "@/lib/validation";
import { submitStudentSubmission } from "@/lib/student";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handler(async (req: Request, ctx: Ctx) => {
  const session = await requireStudentApi();
  const { id } = await ctx.params;
  const raw = await req.text();
  const body = raw ? JSON.parse(raw) : {};
  const parsed = submitSchema.parse(body);
  const result = await submitStudentSubmission(id, session.sub, parsed);
  return json({ ok: true, ...result });
});
