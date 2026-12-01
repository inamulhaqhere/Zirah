import { withApi, ok, parseBody } from "@/lib/api/handler";
import { listMine, markRead } from "@/lib/services/notifications";
import { z } from "zod";

export const GET = withApi(async () => ok(await listMine()));

const markSchema = z.object({ id: z.string().min(1).optional() });

export const POST = withApi(async (req) => {
  const input = await parseBody(req, markSchema);
  return ok(await markRead(input));
});
