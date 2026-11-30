import { restRoutes } from "@/lib/api/rest";
import { resourcesDispatch } from "@/lib/services/academic-admin";

export const { GET, POST, PUT, PATCH, DELETE } = restRoutes(resourcesDispatch);
