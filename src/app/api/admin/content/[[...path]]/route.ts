import { restRoutes } from "@/lib/api/rest";
import { contentDispatch } from "@/lib/services/site-content";

export const { GET, POST, PUT, PATCH, DELETE } = restRoutes(contentDispatch);
