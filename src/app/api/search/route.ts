import { withApi, ok } from "@/lib/api/handler";
import { requireSession } from "@/lib/rbac/guard";
import { searchRecords } from "@/lib/services/search";

// Record search for ⌘K. Scoped by the same permissions as the pages it links to.
export const GET = withApi(async (req) => {
  const { user } = await requireSession();
  const q = req.nextUrl.searchParams.get("q") ?? "";
  return ok(await searchRecords(user, q));
});
