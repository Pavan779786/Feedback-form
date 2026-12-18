import { handler, readJson, json } from "@/lib/api";
import { requireStudentApi } from "@/lib/auth";
import { saveAnswersSchema } from "@/lib/validation";
import { saveStudentAnswers } from "@/lib/student";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const session = await requireStudentApi();
  const { id } = await ctx.params;
  const parsed = saveAnswersSchema.parse(await readJson(req));
  const result = await saveStudentAnswers(id, session.sub, parsed.answers);
  return json({ ok: true, ...result });
});
