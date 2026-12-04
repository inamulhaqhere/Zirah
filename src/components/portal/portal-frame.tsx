import { Suspense, type ReactNode } from "react";
import { avatarFor } from "@/lib/services/avatars";
import { listLiveAnnouncements } from "@/lib/services/announcements";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { PortalShell, Skeleton, type LogoTone, type PortalNavItem } from "@/components/ui";
import { ToastProvider } from "@/components/ui/toast";
import { MobileTabBar } from "@/components/ui/mobile-tab-bar";

type DeskKey = "student" | "mentor" | "admin";
import { hasPermission, requirePage } from "@/lib/rbac/guard";
import { divisionLabel, homeFor, type RoleKey } from "@/lib/client/types";

/** One navigation entry; `permission` hides the entry from users who lack all of the keys. */
export interface PortalNavItemDef extends PortalNavItem {
  permission?: string | string[];
}

export interface PortalFrameProps {
  /** Allowed roles; omitted means "any signed-in user who can see at least one navigation entry". */
  roles?: RoleKey[];
  nav: PortalNavItemDef[];
  homeHref: string;
  title: string;
  navLabel?: string;
  profileHref?: string;
  brandTone?: LogoTone;
  /** Where a signed-out visitor is sent. Defaults to the shared `/login`. */
  loginHref?: string;
  children: ReactNode;
}

const STUDENT_HOME = "/portal/student";

export const STUDENT_NAV: PortalNavItemDef[] = [
  { href: STUDENT_HOME, label: "Overview", icon: "LayoutDashboard", section: "Learn" },
  { href: `${STUDENT_HOME}/courses`, label: "My Courses", icon: "BookOpen", section: "Learn" },
  { href: `${STUDENT_HOME}/schedule`, label: "Schedule", icon: "CalendarDays", section: "Learn" },
  { href: `${STUDENT_HOME}/assignments`, label: "Assignments", icon: "NotebookPen", section: "Learn" },
  { href: `${STUDENT_HOME}/quizzes`, label: "Quizzes", icon: "ListChecks", section: "Learn" },
  { href: `${STUDENT_HOME}/labs`, label: "Labs", icon: "FlaskConical", section: "Learn" },
  { href: `${STUDENT_HOME}/doubts`, label: "Doubts", icon: "MessagesSquare", section: "Learn" },
  { href: `${STUDENT_HOME}/office-hours`, label: "Office hours", icon: "Clock", section: "Learn" },
  { href: `${STUDENT_HOME}/discover`, label: "Discover", icon: "Compass", section: "Learn" },
  { href: `${STUDENT_HOME}/attendance`, label: "Attendance", icon: "CalendarCheck", section: "Record" },
  { href: `${STUDENT_HOME}/attendance/appeals`, label: "Appeals", icon: "FileCheck2", section: "Record" },
  { href: `${STUDENT_HOME}/timeline`, label: "Timeline", icon: "Milestone", section: "Record" },
  { href: `${STUDENT_HOME}/report-card`, label: "Report card", icon: "ClipboardList", section: "Record" },
  { href: `${STUDENT_HOME}/certificates`, label: "Certificates", icon: "Award", section: "Record" },
  { href: `${STUDENT_HOME}/payments`, label: "Payments", icon: "CreditCard", section: "Account" },
  { href: `${STUDENT_HOME}/feedback`, label: "Feedback", icon: "Megaphone", section: "Account" },
  { href: `${STUDENT_HOME}/profile`, label: "Profile", icon: "UserRound", section: "Account" },
];

export const MENTOR_NAV: PortalNavItemDef[] = [
  { href: "/portal/mentor", label: "Overview", icon: "LayoutDashboard" },
  { href: "/portal/mentor/courses", label: "Courses", icon: "BookOpen" },
  { href: "/portal/mentor/batches", label: "Batches", icon: "Layers" },
  { href: "/portal/mentor/students", label: "Students", icon: "Users" },
  { href: "/portal/mentor/grading", label: "Grading", icon: "ClipboardList" },
  { href: "/portal/mentor/assignments", label: "Assignments", icon: "ClipboardList" },
  { href: "/portal/mentor/attendance", label: "Attendance", icon: "CalendarCheck" },
  { href: "/portal/mentor/schedule", label: "Schedule", icon: "CalendarDays" },
  { href: "/portal/mentor/availability", label: "Availability", icon: "Clock" },
  { href: "/portal/mentor/leave", label: "Leave", icon: "Hourglass" },
  { href: "/portal/mentor/library", label: "Library", icon: "Library" },
  { href: "/portal/mentor/alerts", label: "Alerts", icon: "Bell" },
  { href: "/portal/mentor/doubts", label: "Doubts", icon: "MessagesSquare" },
  { href: "/portal/mentor/appeals", label: "Appeals", icon: "FileCheck2" },
  { href: "/portal/mentor/analytics", label: "Analytics", icon: "ChartColumn" },
  { href: "/portal/mentor/feedback", label: "Feedback", icon: "MessagesSquare" },
  { href: "/portal/mentor/profile", label: "Profile", icon: "UserRound" },
];

export const ADMIN_NAV: PortalNavItemDef[] = [
  { href: "/admin", label: "Overview", icon: "LayoutDashboard", permission: "reports.view" },
  { href: "/admin/divisions", label: "Divisions", icon: "Building2", permission: "divisions.view", section: "Organisation" },
  { href: "/admin/users", label: "Users", icon: "Users", permission: "users.view", section: "Organisation" },
  { href: "/admin/staff", label: "Staff & Invitations", icon: "UserPlus", permission: "staff.invite", section: "Organisation" },
  { href: "/admin/roles", label: "Roles", icon: "ShieldCheck", permission: "roles.view", section: "Organisation" },
  { href: "/admin/mentors", label: "Mentors", icon: "UserCog", permission: "mentors.assign", section: "Organisation" },
  { href: "/admin/students", label: "Students", icon: "GraduationCap", permission: "students.view", section: "Organisation" },
  { href: "/admin/applications", label: "Applications", icon: "ClipboardList", permission: ["students.enroll", "inquiries.manage"], section: "Organisation" },
  { href: "/admin/admissions", label: "Admissions", icon: "FileCheck2", permission: ["students.enroll", "crossdivision.approve"], section: "Organisation" },
  { href: "/admin/courses", label: "Courses", icon: "BookOpen", permission: "courses.view", section: "Learning" },
  { href: "/admin/curriculum", label: "Curriculum", icon: "ScrollText", permission: "curriculum.approve", section: "Learning" },
  { href: "/admin/batches", label: "Batches", icon: "Layers", permission: "batches.view", section: "Learning" },
  { href: "/admin/classes", label: "Classes", icon: "Video", permission: ["classes.schedule", "batches.view"], section: "Learning" },
  { href: "/admin/attendance", label: "Attendance", icon: "CalendarCheck", permission: ["attendance.view", "attendance.overview"], section: "Learning" },
  { href: "/admin/progress", label: "Progress", icon: "TrendingUp", permission: ["progress.view", "progress.overview"], section: "Learning" },
  { href: "/admin/interventions", label: "Interventions", icon: "TriangleAlert", permission: ["alerts.overview", "alerts.review"], section: "Learning" },
  { href: "/admin/approvals", label: "Approvals", icon: "FileCheck2", permission: ["payments.record", "students.enroll", "alerts.review", "inquiries.manage"], section: "Operations" },
  { href: "/admin/certificates", label: "Certificates", icon: "Award", permission: "certificates.view", section: "Learning" },
  { href: "/admin/payments", label: "Payments", icon: "Wallet", permission: "payments.record", section: "Operations" },
  { href: "/admin/finance", label: "Finance", icon: "ChartColumn", permission: "reports.view", section: "Operations" },
  { href: "/admin/inquiries", label: "Inquiries", icon: "MailOpen", permission: "inquiries.manage", section: "Operations" },
  { href: "/admin/testimonials", label: "Testimonials", icon: "MessagesSquare", permission: "settings.manage", section: "Operations" },
  { href: "/admin/blog", label: "Blogs", icon: "BookOpen", permission: "settings.manage", section: "Operations" },
  { href: "/admin/announcements", label: "Announcements", icon: "Megaphone", permission: "settings.manage", section: "Operations" },
  { href: "/admin/maintenance", label: "Maintenance", icon: "Wrench", permission: "settings.manage", section: "Operations" },
  { href: "/admin/content", label: "Site editor", icon: "LayoutPanelTop", permission: "settings.manage", section: "Operations" },
  { href: "/admin/payment-accounts", label: "Payment accounts", icon: "Landmark", permission: "settings.manage", section: "Operations" },
  { href: "/admin/audit", label: "Audit Logs", icon: "History", permission: "audit.view", section: "Operations" },
  { href: "/admin/settings", label: "Settings", icon: "Settings", permission: "settings.manage", section: "Operations" },
  { href: "/admin/ai", label: "AI Features", icon: "BrainCircuit", permission: "ai.manage", section: "Operations" },
  { href: "/admin/reports", label: "Reports", icon: "ChartColumn", permission: "reports.view", section: "Operations" },
];

const keysOf = (keys: string | string[] | undefined): string[] => (keys === undefined ? [] : Array.isArray(keys) ? keys : [keys]);

/** Every permission that opens at least one admin navigation entry. */
const ADMIN_KEYS = ADMIN_NAV.flatMap((item) => keysOf(item.permission));

// An entry without a permission key (every STUDENT_NAV and MENTOR_NAV item) is open to
// anyone the role check already let in; only entries that name permissions are filtered.
const canSee = (keys: string | string[] | undefined, user: Parameters<typeof hasPermission>[0]) => {
  const required = keysOf(keys);
  return required.length === 0 || required.some((key) => hasPermission(user, key));
};

/**
 * Session-checked dashboard shell: the page shows a skeleton while the session
 * loads, then the sidebar filtered to what the user is allowed to open.
 */
export function PortalFrame({ roles, nav, homeHref, title, navLabel, profileHref, brandTone, loginHref, children }: PortalFrameProps) {
  return (
    <Suspense fallback={<PortalSkeleton />}>
      <PortalChrome
        roles={roles}
        nav={nav}
        homeHref={homeHref}
        title={title}
        navLabel={navLabel}
        profileHref={profileHref}
        brandTone={brandTone}
        loginHref={loginHref}
      >
        {children}
      </PortalChrome>
    </Suspense>
  );
}

async function PortalChrome({ roles, nav, homeHref, title, navLabel, profileHref, brandTone, loginHref, children }: PortalFrameProps) {
  // Portal chrome is per-user: the session lookup reads the clock (permission expiry) and
  // cookies, so it must never be prerendered at build time.
  await connection();
  // No session → the portal's own sign-in (or /login); wrong role → the role's home page.
  const session = await requirePage({ roles, loginPath: loginHref });
  const user = session.user;

  // Students and mentors belong to their own portal; an admin page is theirs only
  // when they hold one of the admin permissions.
  if (!roles && (user.roleKey === "STUDENT" || user.roleKey === "MENTOR") && !ADMIN_KEYS.some((key) => hasPermission(user, key))) {
    redirect(homeFor(user.roleKey));
  }

  const items = nav.filter((item) => canSee(item.permission, user));
  if (items.length === 0) redirect("/forbidden");

  const [photo, announcements] = await Promise.all([
    avatarFor(user.id),
    listLiveAnnouncements(user.roleKey === "STUDENT" ? "STUDENT" : user.roleKey === "MENTOR" ? "MENTOR" : "ADMIN", 3),
  ]);

  const densityCookie = (await cookies()).get("zirah-density")?.value;
  const density = densityCookie === "compact" ? "compact" : "comfortable";

  const desk: DeskKey | undefined =
    homeHref === STUDENT_HOME ? "student" : homeHref.includes("/mentor") ? "mentor" : homeHref.includes("admin") ? "admin" : undefined;
  const tabs = items.slice(0, 5).map(({ href, label, icon }) => ({ href, label, icon }));

  return (
    <div data-desk={desk} className="contents">
      <ToastProvider>
        <PortalShell
          nav={items}
          user={{
            name: [user.firstName, user.lastName].filter(Boolean).join(" ").trim() || "Unnamed",
            email: user.email,
            avatarSrc: photo ? `/api/avatars/${user.id}?v=${photo.updatedAt.getTime()}` : null,
          }}
          announcements={announcements}
          divisionLabel={user.roleKey === "SUPER_ADMIN" ? "All divisions" : divisionLabel(user.divisionCode) ?? undefined}
          homeHref={homeHref}
          brandTone={brandTone}
          profileHref={profileHref ?? `${homeHref}/profile`}
          title={title}
          navLabel={navLabel ?? title}
          density={density}
          notificationsHref={`${homeHref}/notifications`}
        >
          {children}
        </PortalShell>
        <MobileTabBar items={tabs} />
      </ToastProvider>
    </div>
  );
}

/** Full-page silhouette (top bar + content) shown while the session is checked. */
export function PortalSkeleton() {
  return (
    <div aria-hidden className="min-h-dvh bg-mist lg:pl-64">
      <div className="flex h-16 items-center gap-3 border-b border-line bg-white px-4 sm:px-6 lg:px-8">
        <Skeleton className="size-10 rounded-full lg:hidden" />
        <Skeleton className="h-5 w-32" />
        <Skeleton className="ml-auto h-8 w-44 rounded-full" />
      </div>
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-9 w-64" />
            <Skeleton className="h-4 w-96 max-w-full" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28 rounded-card" />
            <Skeleton className="h-28 rounded-card" />
            <Skeleton className="h-28 rounded-card" />
            <Skeleton className="h-28 rounded-card" />
          </div>
        </div>
      </div>
    </div>
  );
}
