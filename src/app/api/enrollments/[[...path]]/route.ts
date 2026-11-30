import { restRoutes } from "@/lib/api/rest";
import { enrollmentsDispatch } from "@/lib/services/academic-admin";

export const { GET, POST, PUT, PATCH, DELETE } = restRoutes(enrollmentsDispatch);
