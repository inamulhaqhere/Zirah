import { restRoutes } from "@/lib/api/rest";
import { attendanceDispatch } from "@/lib/services/classroom";

export const { GET, POST, PUT, PATCH, DELETE } = restRoutes(attendanceDispatch);
