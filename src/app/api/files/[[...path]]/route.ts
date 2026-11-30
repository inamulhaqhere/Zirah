import { restRoutes } from "@/lib/api/rest";
import { filesDispatch } from "@/lib/services/files";

export const { GET, POST } = restRoutes(filesDispatch);
