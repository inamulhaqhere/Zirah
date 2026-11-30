import { withApi } from "@/lib/api/handler";
import { jsonResponse, listSchema, parseList } from "@/lib/api/request";
import { publicCourseListShape } from "@/lib/validation/public";
import { listPublishedCourses } from "@/lib/services/public-courses";


export const GET = withApi(async (req) => jsonResponse(await listPublishedCourses(parseList(req, listSchema(publicCourseListShape)))));
