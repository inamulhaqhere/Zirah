"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, X } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { buttonClasses } from "./button";
import { cn } from "./cn";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { SiteSearch } from "@/components/public/site-search";

export interface PublicNavLink {
  href: string;
  label: string;
}

/** Approved navigation for the public site. */
export const PUBLIC_NAV: readonly PublicNavLink[] = [
  { href: "/", label: "Home" },
  { href: "/courses", label: "Courses" },
  { href: "/blog", label: "Blog" },
  { href: "/approach", label: "Learning Approach" },
  { href: "/divisions", label: "Divisions" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export const PUBLIC_HEADER_LINKS = {
  search: "/courses",
  login: "/login",
  register: "/register",
} as const;

export interface PublicHeaderProps {
  links?: readonly PublicNavLink[];
  className?: string;
  /** Uploaded header logo from the site editor; falls back to the built-in mark. */
  logoSrc?: string | null;
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface ActiveNavProps {
  links: readonly PublicNavLink[];
  vertical?: boolean;
  onNavigate?: () => void;
}

const LINK =
  "whitespace-nowrap rounded-full px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-offset-2 xl:px-2";

function NavList({
  links,
  pathname,
  onNavigate,
  vertical = false,
}: {
  links: readonly PublicNavLink[];
  /** `null` while the pathname is not available yet (Suspense fallback). */
  pathname: string | null;
  onNavigate?: () => void;
  vertical?: boolean;
}) {
  return (
    <ul className={cn("flex items-center", vertical ? "flex-col items-stretch gap-1" : "gap-1")}>
      {links.map((link) => {
        const active = pathname ? isActive(pathname, link.href) : false;
        return (
          <li key={link.href} className={vertical ? "list-none" : undefined}>
            <Link
              href={link.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                LINK,
                vertical && "flex items-center justify-between px-4 py-3 text-base",
                active
                  ? "bg-white text-red shadow-soft"
                  : vertical
                    ? "text-ink-700 hover:bg-mist hover:text-red"
                    : "text-ink-700 hover:bg-white/70 hover:text-red"
              )}
            >
              {link.label}
              {vertical && active && <span className="size-1.5 rounded-full bg-red" aria-hidden />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Reads the current path for the active state (wrapped in Suspense by the header). */
function ActiveNav({ links, vertical, onNavigate }: ActiveNavProps) {
  const pathname = usePathname();
  return <NavList links={links} pathname={pathname} vertical={vertical} onNavigate={onNavigate} />;
}

const ICON_BUTTON =
  "inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink-700 transition-colors hover:bg-white/80 hover:text-red";

/**
 * Sticky glass header of the public site. It shows the Zirah | ACADEMY lockup
 * and nothing else as a brand mark.
 */
export function PublicHeader({ links = PUBLIC_NAV, className, logoSrc }: PublicHeaderProps) {
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Close the mobile panel with Escape (focus returns to the menu button) or an outside press.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <header ref={panelRef} className={cn("sticky top-0 z-40 overflow-x-clip border-b border-line/70 zirah-glass", className)}>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:h-18 lg:gap-4 lg:px-8">
        <Logo variant="lockup" tone="dark" height={32} className="h-7 w-auto sm:h-8" srcHref={logoSrc} />

        <nav aria-label="Main" className="hidden 2xl:block">
          <div className="rounded-full border border-line/70 bg-white/70 p-1">
            <Suspense fallback={<NavList links={links} pathname={null} />}>
              <ActiveNav links={links} />
            </Suspense>
          </div>
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <span className="hidden sm:inline-flex">
            <ThemeToggle className="hover:bg-white/80 hover:text-red" />
          </span>
          <SiteSearch />
          <span className="hidden shrink-0 items-center gap-1 whitespace-nowrap sm:inline-flex sm:gap-2">
            <Link href={PUBLIC_HEADER_LINKS.login} className={buttonClasses({ variant: "ghost", size: "sm" })}>
              Log in
            </Link>
            <Link href={PUBLIC_HEADER_LINKS.register} className={buttonClasses({ variant: "primary", size: "sm" })}>
              Join the Academy
              <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
            </Link>
          </span>
          <button
            ref={menuButtonRef}
            type="button"
            className={cn(ICON_BUTTON, "2xl:hidden")}
            aria-expanded={open}
            aria-controls="public-mobile-menu"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" strokeWidth={1.75} aria-hidden /> : <Menu className="size-5" strokeWidth={1.75} aria-hidden />}
            <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          </button>
        </div>
      </div>

      <div
        id="public-mobile-menu"
        hidden={!open}
        className="border-t border-line/70 bg-white/95 backdrop-blur-lg 2xl:hidden"
      >
        <nav aria-label="Main" className="px-3 py-3">
          <Suspense fallback={<NavList links={links} pathname={null} vertical />}>
            <ActiveNav links={links} vertical onNavigate={() => setOpen(false)} />
          </Suspense>
        </nav>
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 sm:hidden">
          <span className="text-sm font-semibold text-ink-700">Theme</span>
          <ThemeToggle />
        </div>
        <div className="flex flex-col gap-2 border-t border-line px-4 py-4 sm:flex-row sm:items-center">
          <Link
            href={PUBLIC_HEADER_LINKS.login}
            className={cn(buttonClasses({ variant: "secondary", size: "md" }), "flex-1")}
            onClick={() => setOpen(false)}
          >
            Log in
          </Link>
          <Link
            href={PUBLIC_HEADER_LINKS.register}
            className={cn(buttonClasses({ variant: "primary", size: "md" }), "flex-1")}
            onClick={() => setOpen(false)}
          >
            Join the Academy
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Link>
        </div>
      </div>
    </header>
  );
}
