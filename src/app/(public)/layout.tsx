import { PublicFooter, PublicHeader } from "@/components/ui";
import { getCurrentYear } from "@/components/public/data";

/**
 * Shell of the public website: glass header, the page's `<main>`, ink footer.
 * The skip link is the first focusable element on every public page.
 */
export default async function PublicLayout({ children }: LayoutProps<"/">) {
  const year = await getCurrentYear();

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-white font-sans text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-ink focus:px-5 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <PublicHeader />

      {children}

      <PublicFooter year={year} />
    </div>
  );
}
