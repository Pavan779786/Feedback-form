import { handler, json, ApiError } from "@/lib/api";
import { requireStudentApi } from "@/lib/auth";
import { ensureStudentSubmission } from "@/lib/student";

type Ctx = { params: Promise<{ formId: string }> };

export const POST = handler(async (_req: Request, ctx: Ctx) => {
  const session = await requireStudentApi();
  const { formId } = await ctx.params;
  const result = await ensureStudentSubmission(formId, session.sub);
  if (!result.ok) {
    const status = result.reason === "not_found" ? 404 : result.reason === "already_submitted" ? 409 : result.reason === "inactive" ? 403 : 403;
    throw new ApiError(result.message, status);
  }
  return json({ submissionId: result.submissionId, resumed: result.resumed });
});
