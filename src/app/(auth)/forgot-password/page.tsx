import { AuthCard } from "@/components/auth/auth-shell";
import { AuthGate } from "@/components/auth/auth-gate";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { AuthFooterLink } from "@/components/auth/auth-footer";

export const metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthGate>
      <AuthCard
        title="Reset your password"
        description="Enter your email and we will send you a link to choose a new password."
        footer={<AuthFooterLink href="/login">Remembered it? Sign in</AuthFooterLink>}
      >
        <ForgotPasswordForm />
        <p className="mt-6 text-sm text-ink-500">
          No email arrived? Ask your division administrator to reset it for you — they can issue a temporary
          password from the admin console.
        </p>
      </AuthCard>
    </AuthGate>
  );
}
