import { handler, json } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { getAnalytics, parseAnalyticsFilters } from "@/lib/analytics";

export const GET = handler(async (req: Request) => {
  await requireAdminApi();
  const url = new URL(req.url);
  const data = await getAnalytics(parseAnalyticsFilters(url.searchParams));
  return json(data);
});
