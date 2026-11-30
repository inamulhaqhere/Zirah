import { withApi } from "@/lib/api/handler";
import { jsonResponse, pathParam } from "@/lib/api/request";
import { getPublishedCourse } from "@/lib/services/public-courses";


export const GET = withApi(async (_req, ctx: { params: Promise<{ slug: string }> }) => jsonResponse(await getPublishedCourse(await pathParam(ctx, "slug"))));
