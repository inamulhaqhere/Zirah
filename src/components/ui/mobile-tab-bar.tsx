"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ICONS, type NavIconName } from "./nav-icons";
import { cn } from "./cn";

export interface TabItem {
  href: string;
  label: string;
  icon: NavIconName;
}

function isActive(pathname: string, href: string) {
  if (href === "/admin" || href === "/portal/student" || href === "/portal/mentor") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Five primary destinations as a bottom bar on phones. The rail above uses the
 * same links, so nothing here is a new destination — only a thumb-reachable copy.
 */
export function MobileTabBar({ items }: { items: TabItem[] }) {
  const pathname = usePathname();
  if (items.length === 0) return null;
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur md:hidden print:hidden"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-1">
        {items.slice(0, 5).map((item) => {
          const Icon = NAV_ICONS[item.icon];
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 rounded-control px-1 py-2 text-[11px] font-medium transition-colors",
                  active ? "text-accent" : "text-muted hover:text-ink"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-10 items-center justify-center rounded-full transition-colors",
                    active ? "bg-accent-soft" : "bg-transparent"
                  )}
                >
                  <Icon className="size-[19px]" strokeWidth={active ? 2.1 : 1.75} aria-hidden />
                </span>
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
