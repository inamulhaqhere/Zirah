import { restRoutes } from "@/lib/api/rest";
import { avatarsDispatch } from "@/lib/services/avatars";

export const { GET, POST, PATCH, DELETE } = restRoutes(avatarsDispatch);
