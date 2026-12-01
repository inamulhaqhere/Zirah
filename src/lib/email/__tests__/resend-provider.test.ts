// Unit tests for the Resend provider: request shape and how API answers map to SendResult.
// fetch is stubbed, so no request leaves the machine and no email is sent.
import { afterEach, describe, expect, it, vi } from "vitest";
import { getEmailProvider, sendEmail } from "@/lib/email";

const message = { to: "student@example.test", subject: "Reset your password", text: "Open this link." };

function stubFetch(status: number, body: unknown) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("resend email provider", () => {
  it("posts the message to Resend and reports the returned id", async () => {
    vi.stubEnv("EMAIL_PROVIDER", "resend");
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("EMAIL_FROM", "Zirah Academy <no-reply@example.test>");
    const fetchMock = stubFetch(200, { id: "01a22feb-1c9b-7656-8031-44c6a892d410" });

    const result = await sendEmail(message);

    expect(result).toEqual({ delivered: true, provider: "resend", messageId: "01a22feb-1c9b-7656-8031-44c6a892d410" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer re_test_key");
    expect(JSON.parse(String(init.body))).toMatchObject({
      from: "Zirah Academy <no-reply@example.test>",
      to: ["student@example.test"],
      subject: message.subject,
      text: message.text,
    });
  });

  it("surfaces the API rejection instead of claiming delivery", async () => {
    vi.stubEnv("EMAIL_PROVIDER", "resend");
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    stubFetch(403, { statusCode: 403, name: "validation_error", message: "You can only send testing emails to your own address." });

    const result = await sendEmail(message);

    expect(result.delivered).toBe(false);
    expect(result.provider).toBe("resend");
    expect(result.error).toContain("only send testing emails");
  });

  it("fails fast when the key is missing", async () => {
    vi.stubEnv("EMAIL_PROVIDER", "resend");
    vi.stubEnv("RESEND_API_KEY", "");
    const fetchMock = stubFetch(200, { id: "unused" });

    const result = await getEmailProvider()!.send(message);

    expect(result).toEqual({ delivered: false, provider: "resend", error: "RESEND_API_KEY is not set." });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
