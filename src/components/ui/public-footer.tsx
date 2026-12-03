"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./logo";

export interface FooterLink {
  label: string;
  href: string;
}

export interface FooterLinkGroup {
  title: string;
  links: FooterLink[];
}

export interface FooterSocialLink {
  /** Accessible name, e.g. "Zirah Academy on YouTube". */
  label: string;
  /** Real, verified URL. Icons are only rendered when an href is supplied. */
  href: string;
  /** Icon element to show, e.g. a brand SVG from `/public/brand`. */
  icon: ReactNode;
}

export interface PublicFooterProps {
  groups?: FooterLinkGroup[];
  /** Social profiles. Leave empty until real URLs exist; nothing is rendered without an href. */
  socialLinks?: FooterSocialLink[];
  /** Legal links such as Privacy Policy. Rendered only when supplied. */
  legalLinks?: FooterLink[];
  /** Year for the copyright line. Omit to leave the copyright undated. */
  year?: number;
  className?: string;
  logoSrc?: string | null;
  /** Copy may be plain text or an in-place editable node. */
  tagline?: ReactNode;
  copyright?: ReactNode;
}

const DEFAULT_GROUPS: FooterLinkGroup[] = [
  {
    title: "Academy",
    links: [
      { label: "About", href: "/about" },
      { label: "Learning Approach", href: "/approach" },
      { label: "Divisions", href: "/divisions" },
      { label: "Verify a certificate", href: "/verify" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    title: "Programs",
    links: [
      { label: "Courses", href: "/courses" },
      { label: "Blog", href: "/blog" },
      { label: "Blog RSS", href: "/blog/rss.xml" },
    ],
  },
  {
    title: "Get started",
    links: [
      { label: "Apply online", href: "/apply" },
      { label: "Track an application", href: "/apply/status" },
      { label: "Join the Academy", href: "/register" },
      { label: "Log in", href: "/login" },
    ],
  },
];

const FOOTER_LINK = "rounded-full text-sm text-white/75 transition-colors hover:text-white";

/** Ink footer of the public site. */
export function PublicFooter({
  groups = DEFAULT_GROUPS,
  socialLinks = [],
  legalLinks = [],
  year,
  className,
  logoSrc,
  tagline,
  copyright,
}: PublicFooterProps) {
  return (
    <footer className={className}>
      <div className="border-t-4 border-red bg-ink text-white">
        <div className="mx-auto grid max-w-7xl gap-x-8 gap-y-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:px-8 lg:py-16">
          <div className="max-w-sm">
            <Logo variant="stacked" tone="light" height={84} srcHref={logoSrc} />
            <p className="mt-5 font-sans text-sm font-bold tracking-[0.14em] text-white">MASTERY. ORIGINALITY. BELONGING.</p>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              {tagline ?? "Your starting point does not determine how far you can go."}
            </p>
          </div>

          {groups.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h3 className="font-sans text-xs font-semibold tracking-[0.18em] text-white/60 uppercase">{group.title}</h3>
              <ul className="mt-4 flex flex-col items-start gap-2.5">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={`${FOOTER_LINK} focus-visible:outline-white`}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          {socialLinks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 md:col-span-2 lg:col-span-4">
              {socialLinks.map((social) => (
                <a
                  key={social.href}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex size-10 items-center justify-center rounded-full border border-white/15 text-white/85 transition-colors hover:border-white/40 hover:bg-white/10 [&>svg]:size-5"
                >
                  {social.icon}
                  <span className="sr-only">{social.label}</span>
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p className="text-sm text-white/60">
              © {year ? `${year} ` : ""}
              {copyright ?? "Zirah Academy. All rights reserved."}
            </p>
            {legalLinks.length > 0 && (
              <ul className="flex items-center gap-5">
                {legalLinks.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={`${FOOTER_LINK} focus-visible:outline-white`}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
