"use client";

// Shown when a page in this group throws while rendering.
import { RotateCcw } from "lucide-react";
import { Alert, Button } from "@/components/ui";
import { AuthCard } from "@/components/auth/auth-shell";

export default function AuthError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <AuthCard title="Something went wrong" description="The page could not be loaded.">
      <Alert variant="danger" title="Please try again." className="mb-6">
        <p>If the problem keeps happening, reload the page or go back to the website.</p>
      </Alert>
      <Button onClick={reset} leftIcon={<RotateCcw />}>
        Try again
      </Button>
    </AuthCard>
  );
}
