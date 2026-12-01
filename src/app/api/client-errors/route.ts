// Client-side crash reports. The browser boundary posts here; the line lands in the server
// log next to API failures, so a user-facing error is never invisible to the operator.
import { z } from "zod";
import { NextResponse } from "next/server";
import { connection } from "next/server";
import { logEvent } from "@/lib/observability/logger";

const bodySchema = z.object({
  message: z.string().max(2000).optional(),
  digest: z.string().max(200).optional(),
  url: z.string().max(2000).optional(),
});

export async function POST(req: Request) {
  await connection();
  // Same-origin only: this endpoint accepts writes from the browser.
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return NextResponse.json({ ok: false }, { status: 403 });
    } catch {
      return NextResponse.json({ ok: false }, { status: 403 });
    }
  }
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 422 });
  logEvent("error", "client.crash", {
    message: parsed.data.message,
    digest: parsed.data.digest,
    url: parsed.data.url,
    userAgent: req.headers.get("user-agent")?.slice(0, 200),
  });
  return NextResponse.json({ ok: true });
}
