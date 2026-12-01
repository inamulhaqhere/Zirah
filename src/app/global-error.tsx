"use client";

import { useEffect } from "react";
import Link from "next/link";

/**
 * Root error boundary: replaces the whole document when a layout throws, so it carries its
 * own <html>/<body> and cannot use the site's providers or fonts. Inline styles keep it
 * rendering even when the stylesheet itself is the thing that failed.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Send the crash to the server log, where it is one structured line with a request id.
    void fetch("/api/client-errors", {
      method: "POST",
      headers: { "content-type": "application/json", "x-requested-with": "zirah" },
      body: JSON.stringify({ message: error.message, digest: error.digest, url: window.location.href }),
      keepalive: true,
    }).catch(() => {});
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#f6f4ef", color: "#1c1b18", fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px" }}>
          <div
            style={{
              maxWidth: "32rem",
              width: "100%",
              background: "#ffffff",
              border: "1px solid #e2ddd2",
              borderRadius: "16px",
              padding: "32px",
              boxShadow: "0 1px 2px rgba(20,18,14,0.06)",
            }}
          >
            <p style={{ margin: 0, fontSize: "12px", letterSpacing: "0.14em", textTransform: "uppercase", color: "#8a8273" }}>ZIRAH Academy</p>
            <h1 style={{ margin: "12px 0 8px", fontSize: "24px", lineHeight: 1.25 }}>This page didn’t load</h1>
            <p style={{ margin: 0, fontSize: "15px", lineHeight: 1.6, color: "#4a463d" }}>
              Something went wrong on our side, and your data is safe. Try again, or go back to the homepage.
            </p>
            {error.digest ? (
              <p style={{ margin: "12px 0 0", fontSize: "12px", color: "#8a8273" }}>Reference: {error.digest}</p>
            ) : null}
            <div style={{ display: "flex", gap: "12px", marginTop: "24px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={reset}
                style={{ background: "#1c1b18", color: "#ffffff", border: 0, borderRadius: "10px", padding: "10px 18px", fontSize: "14px", fontWeight: 600, cursor: "pointer" }}
              >
                Try again
              </button>
              <Link
                href="/"
                style={{ border: "1px solid #d5cfc2", borderRadius: "10px", padding: "10px 18px", fontSize: "14px", fontWeight: 600, color: "#1c1b18", textDecoration: "none" }}
              >
                Back to homepage
              </Link>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
