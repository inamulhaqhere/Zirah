// Permission catalogue and role → permission map. Deny by default: anything not listed is forbidden.
import type { RoleKey } from "@prisma/client";

export const PERMISSIONS = {
  "users.view": "View user accounts",
  "users.manage": "Create, edit and change account status of users",
  "staff.invite": "Invite staff members with a role and division",
  "staff.permissions": "Grant or revoke extra staff permissions and division access",
  "roles.view": "View roles and permission assignments",
  "divisions.view": "View division settings",
  "divisions.manage": "Edit division settings",
  "mentors.assign": "Assign mentors to batches",
  "students.view": "View student records within division scope",
  "students.enroll": "Enroll students and approve enrollments",
  "students.manage": "Edit and manage student accounts",
  "courses.view": "View courses including drafts within division scope",
  "courses.create": "Create and edit course drafts",
  "curriculum.approve": "Approve or reject curriculum",
  "courses.publish": "Publish, archive or retire courses",
  "batches.view": "View batches within division scope",
  "batches.manage": "Create and edit batches",
  "classes.schedule": "Schedule classes and sessions",
  "classes.conduct": "Run and end live class sessions",
  "attendance.view": "View attendance records",
  "attendance.mark": "Record manual attendance during a session",
  "attendance.correct": "Approve and apply attendance corrections",
  "attendance.overview": "Division-wide attendance oversight",
  "grades.view": "View grades",
  "grades.grade": "Grade assignments and quizzes",
  "grades.correct": "Correct grades after they were published",
  "resources.view": "View learning materials",
  "resources.manage": "Upload and manage materials",
  "alerts.view": "View intervention alerts for assigned students",
  "alerts.review": "Review, resolve or dismiss intervention alerts",
  "alerts.overview": "Division-wide intervention monitoring",
  "certificates.view": "View certificates within scope",
  "certificates.issue": "Generate and issue certificates",
  "certificates.revoke": "Revoke or correct issued certificates",
  "audit.view": "Read audit logs",
  "settings.manage": "Change system configuration",
  "ai.manage": "Configure AI features and providers",
  "reports.view": "Access reports and analytics",
  "crossdivision.approve": "Approve or reject cross-division enrollment requests",
  "availability.manage": "Manage availability, office hours and leave",
  "leave.approve": "Approve or reject leave requests",
  "feedback.give": "Submit teaching feedback as a student",
  "feedback.manage": "Write feedback for assigned students",
  "progress.view": "View progress of assigned students",
  "progress.overview": "Division-wide academic progress monitoring",
  "inquiries.manage": "Handle contact inquiries",
  "payments.record": "Record external payments for paid enrollments",
  "labs.manage": "Create and review labs",
  "quizzes.manage": "Create and manage quizzes",
  "profile.own": "View and edit own profile",
  "timeline.view": "View own academic timeline",
  "enroll.self": "Request enrollment in courses",
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;

const MANAGER: PermissionKey[] = [
  "users.view", "users.manage", "staff.invite", "staff.permissions", "roles.view",
  "divisions.view", "divisions.manage", "mentors.assign",
  "students.view", "students.enroll", "students.manage",
  "courses.view", "courses.create", "curriculum.approve", "courses.publish",
  "batches.view", "batches.manage", "classes.schedule",
  "attendance.view", "attendance.mark", "attendance.correct", "attendance.overview",
  "grades.view", "grades.correct",
  "resources.view", "resources.manage",
  "alerts.view", "alerts.review", "alerts.overview",
  "certificates.view", "certificates.issue", "certificates.revoke",
  "audit.view", "settings.manage", "ai.manage", "reports.view",
  "crossdivision.approve", "leave.approve",
  "progress.view", "progress.overview",
  "inquiries.manage", "payments.record", "labs.manage", "quizzes.manage",
  "profile.own",
];

const MENTOR: PermissionKey[] = [
  "courses.view", "batches.view", "classes.schedule", "classes.conduct",
  "attendance.view", "attendance.mark", "resources.view", "resources.manage",
  "grades.view", "grades.grade", "alerts.view", "alerts.review", "progress.view",
  "crossdivision.approve", "availability.manage", "feedback.manage",
  "labs.manage", "quizzes.manage", "certificates.view", "profile.own",
];

const STUDENT: PermissionKey[] = [
  "profile.own", "timeline.view", "feedback.give", "resources.view",
  "attendance.view", "grades.view", "courses.view", "enroll.self",
];

export const ROLE_PERMISSIONS: Record<RoleKey, readonly PermissionKey[]> = {
  SUPER_ADMIN: Object.keys(PERMISSIONS) as PermissionKey[],
  ACADEMIC_MANAGER: MANAGER,
  MENTOR,
  STUDENT,
};

export const ALL_PERMISSION_KEYS = Object.keys(PERMISSIONS) as PermissionKey[];

export function roleHasPermission(role: RoleKey, key: string): boolean {
  if (role === "SUPER_ADMIN") return true;
  return (ROLE_PERMISSIONS[role] as readonly string[]).includes(key);
}
