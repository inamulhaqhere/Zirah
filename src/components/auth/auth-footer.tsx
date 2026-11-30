import Link from "next/link";

/** One link line under an auth card (e.g. "Remembered it? Sign in"). */
export function AuthFooterLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="font-medium text-red-700 underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}
