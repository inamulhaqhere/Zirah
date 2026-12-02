import { withApi, ok, badRequest } from "@/lib/api/handler";
import { listMine, markRead } from "@/lib/services/notifications";
import { z } from "zod";

export const GET = withApi(async () => ok(await listMine()));

const markSchema = z.object({ id: z.string().min(1).optional() });

// "Mark all read" is a POST with nothing to say: an empty body means every row.
export const POST = withApi(async (req) => {
  const raw = (await req.text()).trim();
  if (!raw) return ok(await markRead({}));
  let input: { id?: string };
  try {
    input = markSchema.parse(JSON.parse(raw));
  } catch {
    throw badRequest("Request body must be valid JSON.");
  }
  return ok(await markRead(input));
});
