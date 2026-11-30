import { restRoutes } from "@/lib/api/rest";
import { certificatesDispatch } from "@/lib/services/certificates";

export const { GET, POST, PUT, PATCH, DELETE } = restRoutes(certificatesDispatch);
