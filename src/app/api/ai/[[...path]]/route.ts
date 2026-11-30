import { restRoutes } from "@/lib/api/rest";
import { aiDispatch } from "@/lib/services/ai";

export const { GET, POST, PUT, PATCH, DELETE } = restRoutes(aiDispatch);
