"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { KeyboardEvent } from "react";
import {
  ArrowUp,
  Check,
  ChevronsLeft,
  ChevronsRight,
  Keyboard,
  Link2,
  LogOut,
  Menu,
  Printer,
  Rows3,
  UserRound,
  X,
} from "lucide-react";
import { NAV_ICONS, type NavIconName } from "./nav-icons";
import { CommandMenu, type CommandAction, type CommandItem } from "./command-menu";
import { ConnectionStatus } from "./connection-status";
import { NavHint } from "./nav-hint";
import { ShortcutsSheet, type ShortcutJump } from "./shortcuts-sheet";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Avatar } from "./avatar";
import { Badge } from "./badge";
import { cn } from "./cn";
import { trapTabKey } from "./focus";
import { Logo, type LogoTone } from "./logo";
import { NotificationBell } from "@/components/portal/notification-bell";
import { AnnouncementStrip } from "@/components/portal/announcement-strip";
import type { AnnouncementRow } from "@/lib/services/announcements";
import { useStudentChrome } from "@/components/portal/student-context";
import { ThemeToggle } from "./theme-toggle";
import { apiSend } from "@/lib/client/api";

export interface PortalNavItem {
  href: string;
  label: string;
  icon: NavIconName;
  /** Groups the item under a small section heading. */
  section?: string;
  /** Live count for this destination, filled in by the portal chrome after load. */
  badge?: number;
}

export interface PortalUser {
  name: string;
  email?: string;
  avatarSrc?: string | null;
}

export interface PortalShellProps {
  nav: PortalNavItem[];
  user: PortalUser;
  /** Live announcements for this portal audience. */
  announcements?: AnnouncementRow[];
  /** Division/branch shown as a badge in the top bar. */
  divisionLabel?: string;
  homeHref: string;
  /** Artwork tone of the lockup in the sidebar (defaults to the surface below). */
  brandTone?: LogoTone;
  /** Link of the "Profile" menu item. */
  profileHref?: string;
  /**
   * Context label in the top bar (portal name or page title).
   * Rendered as plain text: pages supply the `<h1>` through `PageHeader`.
   */
  title?: ReactNode;
  /** Right-aligned slot in the top bar. */
  actions?: ReactNode;
  /** Label for the navigation landmark. */
  navLabel?: string;
  /** Starts in a tighter vertical rhythm; the user menu can flip it. */
  density?: "comfortable" | "compact";
  /** "See all notifications" destination; the row is hidden when omitted. */
  notificationsHref?: string;
  /**
   * Portal whose live context the shell reads for the top bar and rail counts.
   * Only the student portal exposes one today; other portals render as before.
   */
  chrome?: "student";
  children: ReactNode;
  className?: string;
}

const SIDEBAR_WIDE = "w-64";
const SIDEBAR_NARROW = "w-[76px]";
const MAIN_WIDE = "md:pl-[76px] lg:pl-64";
const MAIN_NARROW = "md:pl-[76px]";
/** Remembers whether the desktop rail is collapsed. */
const RAIL_KEY = "zirah-rail-collapsed";

const NAV_ITEM = "portal-nav-item flex items-center gap-3 rounded-control px-3 py-2 text-sm font-medium";

function groupBySection(nav: PortalNavItem[]): { section: string | undefined; items: PortalNavItem[] }[] {
  const groups: { section: string | undefined; items: PortalNavItem[] }[] = [];
  for (const item of nav) {
    const current = groups[groups.length - 1];
    if (current && current.section === item.section) current.items.push(item);
    else groups.push({ section: item.section, items: [item] });
  }
  return groups;
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface NavProps {
  nav: PortalNavItem[];
  dark: boolean;
  collapsed: boolean;
  pathname: string | null;
  onNavigate?: () => void;
}

function SidebarNav({ nav, dark, collapsed, pathname, onNavigate }: NavProps) {
  return (
    <nav aria-label="Portal" className="flex flex-col gap-5">
      {groupBySection(nav).map((group, index) => (
        <div key={group.section ?? index} className="flex flex-col gap-1">
          {group.section &&
            (collapsed ? (
              <div aria-hidden className="mx-auto my-1 h-px w-6 bg-current opacity-20" />
            ) : (
              <p className="px-3 pt-1 pb-1 text-[11px] font-semibold tracking-[0.14em] uppercase opacity-60">
                {group.section}
              </p>
            ))}
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const active = pathname ? isActive(pathname, item.href) : false;
              const Icon = NAV_ICONS[item.icon];
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    aria-label={collapsed ? `${item.label}${item.badge ? `, ${item.badge} needing you` : ""}` : undefined}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      NAV_ITEM,
                      "relative",
                      collapsed && "justify-center px-0",
                      active &&
                        "font-semibold before:absolute before:top-1/2 before:left-0 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-full before:bg-accent",
                      dark
                        ? cn(
                            "text-white/75 hover:bg-white/10 hover:text-white",
                            active && "bg-white/10 text-white before:bg-white"
                          )
                        : cn(
                            "text-ink-700 hover:bg-mist hover:text-ink",
                            active && "bg-accent-soft text-ink"
                          )
                    )}
                  >
                    <Icon className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
                    {!collapsed && (
                      <>
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.badge ? (
                          <span className="desk-figure shrink-0 rounded-control bg-white px-1.5 text-[11px] font-semibold text-accent ring-1 ring-accent/25">
                            {item.badge}
                          </span>
                        ) : null}
                      </>
                    )}
                    {collapsed && item.badge ? (
                      <span className="absolute right-2 top-2 size-1.5 rounded-full bg-accent" aria-hidden />
                    ) : null}
                    {item.badge && !collapsed ? <span className="sr-only">, {item.badge} needing you</span> : null}
                    <NavHint className={active ? "opacity-100" : undefined} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function ActiveSidebarNav(props: Omit<NavProps, "pathname">) {
  const pathname = usePathname();
  return <SidebarNav {...props} pathname={pathname} />;
}

function BrandBlock({ homeHref, tone, collapsed }: { homeHref: string; tone: LogoTone; collapsed: boolean }) {
  return (
    <div className={cn("flex h-16 shrink-0 items-center", collapsed ? "justify-center" : "px-5")}>
      {/* Collapsed: the official red Z mark. Expanded: the Zirah | ACADEMY lockup. */}
      <Logo
        variant={collapsed ? "symbol" : "lockup"}
        tone={tone}
        height={30}
        href={homeHref}
      />
    </div>
  );
}

function UserMenu({
  user,
  profileHref,
  onLogout,
  onShowShortcuts,
  density,
  onToggleDensity,
}: {
  user: PortalUser;
  profileHref: string;
  onLogout: () => void;
  onShowShortcuts: () => void;
  density: "comfortable" | "compact";
  onToggleDensity: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const firstItemRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (open) firstItemRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);

  const copyPageLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const printPage = () => {
    setOpen(false);
    // A frame later: the menu is gone before the print preview is painted.
    requestAnimationFrame(() => window.print());
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = rootRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
    if (!items || items.length === 0) return;
    const index = Array.from(items).indexOf(document.activeElement as HTMLElement);

    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
      return;
    }
    let next = -1;
    if (event.key === "ArrowDown") next = (index + 1) % items.length;
    else if (event.key === "ArrowUp") next = (index - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else return;

    event.preventDefault();
    items[next]?.focus();
  };

  return (
    <div ref={rootRef} className="relative" onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-10 items-center gap-2 rounded-full border border-transparent pl-1 pr-2 text-sm font-medium text-ink transition-colors hover:border-line hover:bg-mist"
      >
        <Avatar name={user.name} src={user.avatarSrc} size="sm" decorative />
        <span className="hidden max-w-36 truncate sm:block">{user.name}</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account"
          className="absolute top-full right-0 z-30 mt-2 w-60 animate-zirah-rise rounded-card border border-line bg-white p-1.5 shadow-lift"
        >
          <div className="border-b border-line px-3 pt-1.5 pb-2.5">
            <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
            {user.email && <p className="mt-0.5 truncate text-xs text-muted">{user.email}</p>}
          </div>
          <div className="pt-1.5">
            <Link
              ref={firstItemRef}
              role="menuitem"
              href={profileHref}
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-control px-3 py-2 text-sm text-ink transition-colors hover:bg-mist"
            >
              <UserRound className="size-[18px]" strokeWidth={1.75} aria-hidden />
              Profile
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={copyPageLink}
              className="flex w-full items-center gap-3 rounded-control px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-mist"
            >
              {copied ? (
                <Check className="size-[18px] text-success-700" strokeWidth={2} aria-hidden />
              ) : (
                <Link2 className="size-[18px]" strokeWidth={1.75} aria-hidden />
              )}
              <span aria-live="polite">{copied ? "Link copied" : "Copy page link"}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={printPage}
              className="flex w-full items-center gap-3 rounded-control px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-mist"
            >
              <Printer className="size-[18px]" strokeWidth={1.75} aria-hidden />
              Print this page
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={onToggleDensity}
              className="flex w-full items-center gap-3 rounded-control px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-mist"
            >
              <Rows3 className="size-[18px]" strokeWidth={1.75} aria-hidden />
              {density === "compact" ? "Comfortable layout" : "Compact layout"}
              <span className="ml-auto rounded border border-line px-1.5 text-[11px] text-muted">{density === "compact" ? "on" : "off"}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onShowShortcuts();
              }}
              className="flex w-full items-center gap-3 rounded-control px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-mist"
            >
              <Keyboard className="size-[18px]" strokeWidth={1.75} aria-hidden />
              Keyboard shortcuts
              <kbd className="ml-auto rounded border border-line px-1.5 text-[11px] text-muted">?</kbd>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={onLogout}
              className="mt-1 flex w-full items-center gap-3 rounded-control border-t border-line px-3 py-2 text-left text-sm text-red-700 transition-colors hover:bg-red-50"
            >
              <LogOut className="size-[18px]" strokeWidth={1.75} aria-hidden />
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Tracks window scroll without touching SSR: starts false, updates after mount. */
function useScrolled(threshold = 4) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setScrolled(window.scrollY > threshold));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
    };
  }, [threshold]);

  return scrolled;
}

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/**
 * Dashboard shell shared by the student, mentor and admin portals:
 * collapsible sidebar on desktop, drawer on mobile, sticky top bar with a
 * division badge and a user menu (Profile, Log out).
 */
export function PortalShell({
  nav,
  notificationsHref,
  user,
  announcements,
  divisionLabel,
  homeHref,
  brandTone = "light",
  profileHref = "/profile",
  title,
  actions,
  navLabel = "Portal",
  density = "comfortable",
  children,
  className,
}: PortalShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [layout, setLayout] = useState<"comfortable" | "compact">(density);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const wide = useMediaQuery("(min-width: 1024px)");
  // Under 1024px the rail stays on screen but sheds its labels: icons only,
  // with the accessible name kept on each link.
  const railCollapsed = collapsed || !wide;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const scrolled = useScrolled();
  const [showTop, setShowTop] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  // The rail keeps the width the user chose, across pages and visits.
  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(RAIL_KEY) === "1");
    } catch {
      // Storage denied: the rail simply starts expanded.
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      const next = !value;
      try {
        window.localStorage.setItem(RAIL_KEY, next ? "1" : "0");
      } catch {
        // Storage denied: the choice lasts for this visit.
      }
      return next;
    });
  };

  const toggleLayout = () => {
    setLayout((value) => {
      const next = value === "compact" ? "comfortable" : "compact";
      try {
        document.cookie = `zirah-density=${next}; path=/; max-age=31536000; samesite=lax`;
      } catch {
        // Cookie denied: the choice lasts for this page only.
      }
      return next;
    });
  };

  // A new page starts at the top; an in-page hash keeps its own target.
  useEffect(() => {
    if (window.location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname]);

  // A long list offers a way back to the top without a hard flick.
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 900);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Mobile drawer: lock the page, close on Escape, move focus in and back.
  useEffect(() => {
    if (!drawerOpen) return;
    const { overflow } = document.body.style;
    const menuButton = menuButtonRef.current;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    drawerRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKeyDown);
      menuButton?.focus();
    };
  }, [drawerOpen]);

  // Close the drawer when a wide viewport takes over.
  useEffect(() => {
    if (!drawerOpen) return;
    const onResize = (event: MediaQueryListEvent) => {
      if (event.matches) setDrawerOpen(false);
    };
    const query = window.matchMedia("(min-width: 64rem)");
    query.addEventListener("change", onResize);
    return () => query.removeEventListener("change", onResize);
  }, [drawerOpen]);

  // Ends the session on the server, then drops any cached portal data on the client.
  const logout = async () => {
    setDrawerOpen(false);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // A network error is not fatal: the user is still sent to the login page.
    }
    router.replace("/login");
    router.refresh();
  };

  // Keyboard map: `?` opens the list, `g` then a letter jumps to that page,
  // Shift+Q signs out. Typing in a field never triggers any of it.
  useEffect(() => {
    let armedUntil = 0;
    const isTyping = (target: EventTarget | null) => {
      const node = target as HTMLElement | null;
      if (!node || !node.tagName) return false;
      const tag = node.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || node.isContentEditable;
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTyping(event.target)) return;

      if (event.key === "?") {
        event.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      if (event.shiftKey && event.key === "Q") {
        event.preventDefault();
        void logout();
        return;
      }
      const now = Date.now();
      if (event.key === "g" && !event.shiftKey) {
        armedUntil = now + 1200;
        return;
      }
      if (now < armedUntil) {
        const key = event.key.toLowerCase();
        const target = nav.find((item) => item.label[0]?.toLowerCase() === key);
        armedUntil = 0;
        if (target) {
          event.preventDefault();
          router.push(target.href);
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
    // `logout` closes over router only; nav is the jump table.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav, router]);

  // Letters that are unambiguous among this portal's destinations.
  const jumps: ShortcutJump[] = [];
  const seenLetters = new Set<string>();
  for (const item of nav) {
    const letter = item.label[0]?.toLowerCase();
    if (!letter || seenLetters.has(letter)) continue;
    seenLetters.add(letter);
    jumps.push({ key: letter, label: item.label });
  }

  const sidebarDark = brandTone === "dark";
  const student = useStudentChrome();
  const liveNav = student.context || Object.keys(student.badges).length
    ? nav.map((item) => ({ ...item, badge: student.badges[item.href] }))
    : nav;
  const commandItems: CommandItem[] = nav.map((item) => ({ href: item.href, label: item.label, section: item.section }));
  const paymentsHref = nav.find((item) => item.href.endsWith("/payments"))?.href;
  const scheduleHref = nav.find((item) => item.href.endsWith("/schedule"))?.href;
  const commandActions: CommandAction[] = [
    {
      id: "mark-notifications-read",
      label: "Mark all notifications read",
      section: "Notifications",
      run: async () => {
        await apiSend("/api/notifications", "POST", {});
        router.refresh();
      },
    },
    ...(scheduleHref
      ? [{ id: "join-class", label: "Join next class", section: "Classes", run: () => router.push(scheduleHref) }]
      : []),
    ...(paymentsHref
      ? [{ id: "pay-fees", label: "Pay fees or see receipts", section: "Payments", run: () => router.push(paymentsHref) }]
      : []),
    { id: "refresh-page", label: "Refresh this page", section: "Page", run: () => router.refresh() },
  ];
  const sidebarSurface = sidebarDark
    ? "zirah-on-dark border-white/10 bg-ink text-white"
    : "border-line bg-white text-ink";

  const closeDrawer = () => setDrawerOpen(false);
  const navBlock = (collapsedMode: boolean) => (
    <Suspense fallback={<SidebarNav nav={liveNav} dark={sidebarDark} collapsed={collapsedMode} pathname={null} />}>
      <ActiveSidebarNav
        nav={liveNav}
        dark={sidebarDark}
        collapsed={collapsedMode}
        onNavigate={closeDrawer}
      />
    </Suspense>
  );

  return (
    <div data-density={layout} className={cn("zirah-desk min-h-dvh bg-surface-2 text-ink", className)}>
      <a
        href="#portal-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>
      <ConnectionStatus />

      {/* Desktop sidebar — icons only below 1024px */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-col border-r transition-[width] duration-200 md:flex",
          sidebarSurface,
          railCollapsed ? SIDEBAR_NARROW : SIDEBAR_WIDE
        )}
      >
        <BrandBlock homeHref={homeHref} tone={sidebarDark ? "light" : "dark"} collapsed={railCollapsed} />
        <div className={cn("rail-scroll min-h-0 flex-1 overflow-y-auto py-3", railCollapsed ? "px-2" : "px-3")}>{navBlock(railCollapsed)}</div>
        <div className={cn("shrink-0 border-t p-3", sidebarDark ? "border-white/10" : "border-line")}>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!railCollapsed}
            aria-label={railCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "hidden h-9 w-full items-center justify-center gap-2 rounded-control text-sm font-medium transition-colors lg:flex",
              railCollapsed ? "px-0" : "px-3",
              sidebarDark ? "text-white/75 hover:bg-white/10 hover:text-white" : "text-ink-700 hover:bg-mist hover:text-ink"
            )}
          >
            {railCollapsed ? (
              <ChevronsRight className="size-[18px]" strokeWidth={1.75} aria-hidden />
            ) : (
              <>
                <ChevronsLeft className="size-[18px]" strokeWidth={1.75} aria-hidden />
                Collapse
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 animate-fade bg-ink/55" aria-hidden onClick={closeDrawer} />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label={navLabel}
            tabIndex={-1}
            onKeyDown={(event) => trapTabKey(event, event.currentTarget)}
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-drawer flex-col border-r border-line bg-white shadow-lift outline-none"
          >
            <div className="flex h-16 items-center justify-between pl-4 pr-2">
              <Logo variant="lockup" tone="dark" height={28} href={homeHref} />
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close menu"
                className="inline-flex size-10 items-center justify-center rounded-full text-ink-700 hover:bg-mist"
              >
                <X className="size-5" strokeWidth={1.75} aria-hidden />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
              <SidebarNav nav={liveNav} dark={false} collapsed={false} pathname={null} onNavigate={closeDrawer} />
            </div>
            <div className="border-t border-line p-3">
              <div className="mb-2 flex items-center gap-3 px-2">
                <Avatar name={user.name} src={user.avatarSrc} size="sm" decorative />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{user.name}</p>
                  {user.email && <p className="truncate text-xs text-muted">{user.email}</p>}
                </div>
              </div>
              <div className="flex gap-2">
                <Link
                  href={profileHref}
                  onClick={closeDrawer}
                  className="flex-1 rounded-full border border-line px-3 py-2 text-center text-sm font-semibold text-ink hover:bg-mist"
                >
                  Profile
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="flex-1 rounded-full bg-red px-3 py-2 text-center text-sm font-semibold text-white hover:bg-red-800"
                >
                  Log out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className={cn("flex min-h-dvh flex-col transition-[padding] duration-200", railCollapsed ? MAIN_NARROW : MAIN_WIDE)}>
        <header
          className={cn(
            "portal-topbar print-hide sticky top-0 z-20 border-b border-line",
            scrolled ? "bg-white/80 shadow-soft backdrop-blur-md" : "bg-white/95"
          )}
        >
          <div className="flex h-16 items-center gap-2 px-4 sm:px-6 lg:px-8">
            <button
              ref={menuButtonRef}
              type="button"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-control text-ink-700 hover:bg-mist md:hidden"
              aria-expanded={drawerOpen}
              aria-label="Open navigation menu"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu className="size-5" strokeWidth={1.75} aria-hidden />
            </button>
            {student.context ? (
              <div className="hidden min-w-0 flex-col leading-tight sm:flex">
                <p className="truncate text-[13px] font-semibold text-ink">{student.context}</p>
                {title && <p className="truncate text-[11px] text-muted">{title}</p>}
              </div>
            ) : (
              title && <p className="hidden min-w-0 truncate text-base font-semibold text-ink sm:block">{title}</p>
            )}
            {actions && <div className="ml-2 flex min-w-0 items-center gap-2">{actions}</div>}
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <CommandMenu items={commandItems} actions={commandActions} />
              {divisionLabel && (
                <Badge variant="neutral" className="hidden sm:inline-flex" dot>
                  <span className="sr-only">Division: </span>
                  {divisionLabel}
                </Badge>
              )}
              <ThemeToggle className="hover:bg-mist hover:text-ink" />
              <NotificationBell seeAllHref={notificationsHref} />
              <UserMenu user={user} profileHref={profileHref} onLogout={logout} onShowShortcuts={() => setShortcutsOpen(true)} density={layout} onToggleDensity={toggleLayout} />
            </div>
          </div>
        </header>

        <main id="portal-content" tabIndex={-1} className="flex-1 py-6 pb-24 outline-none md:pb-8 lg:py-8">
          {announcements && announcements.length > 0 ? (
            <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
              <AnnouncementStrip items={announcements} />
            </div>
          ) : null}
          {children}
        </main>
      </div>
      <ShortcutsSheet open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} jumps={jumps} />
      {showTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Back to top"
          className="fixed right-4 bottom-24 z-40 grid size-11 place-items-center rounded-full border border-line bg-white text-ink shadow-lg transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:bottom-6 print:hidden"
        >
          <ArrowUp className="size-5" strokeWidth={2} aria-hidden />
        </button>
      )}
    </div>
  );
}
