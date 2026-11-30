import { restRoutes } from "@/lib/api/rest";
import { coursesDispatch } from "@/lib/services/academic-admin";

export const { GET, POST, PUT, PATCH, DELETE } = restRoutes(coursesDispatch);
