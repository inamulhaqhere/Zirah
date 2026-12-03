import { restRoutes } from "@/lib/api/rest";
import { announcementsDispatch } from "@/lib/services/announcements";

export const { GET, POST, PUT, PATCH, DELETE } = restRoutes(announcementsDispatch);
