import { connection } from "next/server";
import { PublicFooter, PublicHeader } from "@/components/ui";
import { getCurrentYear } from "@/components/public/data";
import { MaintenanceScreen } from "@/components/public/maintenance-screen";
import { PublicNoticeBar } from "@/components/public/public-notice-bar";
import { BackToTop, ContactDock } from "@/components/public/site-tools";
import { EditableText, VisualEditor } from "@/components/public/visual-editor";
import { readMaintenance } from "@/lib/services/maintenance";
import { assetUrl, getDraftMap, getSiteContent } from "@/lib/services/site-content";
import { listPublicAnnouncements } from "@/lib/services/announcements";
import { getCurrentSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/guard";

export const instant = false;

const STAFF_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MENTOR"]);

/**
 * Shell of the public website: glass header, the page's `<main>`, ink footer.
 * The skip link is the first focusable element on every public page.
 * While maintenance mode is on every visitor gets the notice; signed-in staff
 * keep browsing with a strip that says the site is hidden from the public.
 */
export default async function PublicLayout({ children }: LayoutProps<"/">) {
  await connection();
  const [year, maintenance, session, content, headerLogo, footerLogo] = await Promise.all([
    getCurrentYear(),
    readMaintenance(),
    getCurrentSession(),
    getSiteContent(),
    assetUrl("logo-header"),
    assetUrl("logo-footer"),
  ]);
  const staffBypass = maintenance.enabled && maintenance.allowStaff && session && STAFF_ROLES.has(session.user.roleKey);

  if (maintenance.enabled && !staffBypass) {
    return <MaintenanceScreen maintenance={maintenance} />;
  }

  const notices = await listPublicAnnouncements(2);
  // Editors get the pencil layer; everyone else gets exactly the published page.
  const canEdit = Boolean(session && hasPermission(session.user, "settings.manage"));
  const draft = canEdit ? await getDraftMap() : {};

  const shell = (
    <div className="flex min-h-dvh flex-1 flex-col bg-white font-sans text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-ink focus:px-5 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {staffBypass ? (
        <p className="bg-amber-500 px-4 py-2 text-center text-xs font-semibold text-amber-950">
          Maintenance mode is on — the public sees the notice. You are signed in, so you can still browse.
        </p>
      ) : null}

      <PublicNoticeBar notices={notices} />

      <PublicHeader logoSrc={headerLogo} />

      {children}

      <PublicFooter
        year={year}
        logoSrc={footerLogo}
        tagline={<EditableText contentKey="footer.tagline" fallback={content["footer.tagline"]} as="span" multiline label="Footer tagline" />}
        copyright={<EditableText contentKey="footer.copyright" fallback={content["footer.copyright"]} as="span" label="Copyright line" />}
      />
      <BackToTop />
      <ContactDock />
    </div>
  );

  if (!canEdit) return shell;
  return (
    <VisualEditor initialDraft={draft} initialSaved={content}>
      {shell}
    </VisualEditor>
  );
}
