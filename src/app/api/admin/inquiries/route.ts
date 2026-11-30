import { withApi } from "@/lib/api/handler";
import { jsonResponse, listSchema, parseList } from "@/lib/api/request";
import { requirePermission } from "@/lib/rbac/guard";
import { inquiryListShape } from "@/lib/validation/admin";
import { listInquiries } from "@/lib/services/admin-inquiries";


export const GET = withApi(async (req) => {
  const { user } = await requirePermission("inquiries.manage");
  return jsonResponse(await listInquiries(user, parseList(req, listSchema(inquiryListShape))));
});
