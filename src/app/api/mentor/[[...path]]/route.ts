import { restRoutes } from "@/lib/api/rest";
import { mentorDispatch } from "@/lib/services/mentor-portal";

export const { GET, POST, PUT, PATCH, DELETE } = restRoutes(mentorDispatch);
