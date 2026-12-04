// Page-level guards for the admin console.
// The sidebar (ADMIN_NAV in components/portal/portal-frame.tsx) only decides what a user
// *sees*; these guards decide what a page may *render*, so a URL typed directly is refused
// before the page body runs. Each entry lists the permissions that open the page (any of).
import { requirePage, type AuthSession } from "./guard";
import type { PermissionKey } from "./permissions";

export const ADMIN_PAGE_GUARDS = {
  "/admin": ["reports.view"],
  "/admin/divisions": ["divisions.view"],
  "/admin/users": ["users.view"],
  "/admin/staff": ["staff.invite"],
  "/admin/roles": ["roles.view"],
  "/admin/mentors": ["mentors.assign"],
  "/admin/students": ["students.view"],
  "/admin/applications": ["students.enroll", "inquiries.manage"],
  "/admin/applications/[id]/resume": ["students.enroll", "inquiries.manage"],
  "/admin/applications/funnel": ["students.enroll", "inquiries.manage"],
  "/admin/admissions": ["students.enroll", "crossdivision.approve"],
  "/admin/courses": ["courses.view"],
  "/admin/curriculum": ["curriculum.approve"],
  "/admin/batches": ["batches.view"],
  "/admin/classes": ["classes.schedule", "batches.view"],
  "/admin/attendance": ["attendance.view", "attendance.overview"],
  "/admin/progress": ["progress.view", "progress.overview"],
  "/admin/interventions": ["alerts.overview", "alerts.review"],
  "/admin/certificates": ["certificates.view"],
  "/admin/certificates/template": ["certificates.view"],
  "/admin/approvals": ["payments.record", "students.enroll", "alerts.review", "inquiries.manage"],
  "/admin/payments": ["payments.record"],
  "/admin/finance": ["reports.view"],
  "/admin/inquiries": ["inquiries.manage"],
  "/admin/testimonials": ["settings.manage"],
  "/admin/blog": ["settings.manage"],
  "/admin/announcements": ["settings.manage"],
  "/admin/maintenance": ["settings.manage"],
  "/admin/content": ["settings.manage"],
  "/admin/payment-accounts": ["settings.manage"],
  "/admin/audit": ["audit.view"],
  "/admin/settings": ["settings.manage"],
  "/admin/ai": ["ai.manage"],
  "/admin/reports": ["reports.view"],
  "/admin/profile": ["profile.own"],
  // Personal inbox: every signed-in staff member may read their own messages.
  "/admin/notifications": ["profile.own"],
} as const satisfies Record<string, readonly PermissionKey[]>;

export type AdminPagePath = keyof typeof ADMIN_PAGE_GUARDS;

/** Called as the first statement of every admin console page. */
export function requireAdminPage(path: AdminPagePath): Promise<AuthSession> {
  return requirePage({ anyPermission: ADMIN_PAGE_GUARDS[path], loginPath: "/admin/login" });
}
