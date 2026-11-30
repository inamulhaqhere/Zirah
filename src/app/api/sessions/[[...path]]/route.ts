import { restRoutes } from "@/lib/api/rest";
import { sessionsDispatch } from "@/lib/services/classroom";

export const { GET, POST, PUT, PATCH, DELETE } = restRoutes(sessionsDispatch);
