import type { ReactNode } from "react";
import { AuthShell } from "@/components/auth/auth-shell";

/** Login, registration, password reset and first-run setup share one centered layout. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <AuthShell>{children}</AuthShell>;
}
