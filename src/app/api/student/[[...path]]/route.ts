import { restRoutes } from "@/lib/api/rest";
import { studentDispatch } from "@/lib/services/student-portal";

export const { GET, POST, PUT, PATCH, DELETE } = restRoutes(studentDispatch);
