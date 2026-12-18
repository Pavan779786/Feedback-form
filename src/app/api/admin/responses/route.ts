import { handler, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { listResponses } from "@/lib/responses";
import { parseAnalyticsFilters } from "@/lib/analytics";

export const GET = handler(async (req: Request) => {
  await requireAdminApi();
  const url = new URL(req.url);
  const range = parseAnalyticsFilters(url.searchParams);
  const statusParam = url.searchParams.get("status") || "ALL";
  const result = await listResponses({
    search: url.searchParams.get("search") ?? undefined,
    formId: url.searchParams.get("formId") || range.formId,
    status: (["ALL", "SUBMITTED", "IN_PROGRESS"].includes(statusParam) ? statusParam : "ALL") as "ALL" | "SUBMITTED" | "IN_PROGRESS",
    courseId: range.courseId,
    batchId: range.batchId,
    from: url.searchParams.get("from") ? range.from : undefined,
    to: url.searchParams.get("to") ? range.to : undefined,
    page: Number(url.searchParams.get("page") || 1),
    pageSize: Number(url.searchParams.get("pageSize") || 10),
    sort: (url.searchParams.get("sort") as "recent" | "oldest" | "rating" | null) ?? "recent",
  });
  return json(result);
});
