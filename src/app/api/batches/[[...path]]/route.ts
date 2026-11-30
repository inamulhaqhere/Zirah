import { restRoutes } from "@/lib/api/rest";
import { batchesDispatch } from "@/lib/services/academic-admin";

export const { GET, POST, PUT, PATCH, DELETE } = restRoutes(batchesDispatch);
