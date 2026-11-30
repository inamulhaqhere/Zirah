// Outbound email behind a small provider interface. Delivery is never simulated:
// without a configured provider the result reports `delivered: false` so callers can record it.

export type EmailMessage = { to: string; subject: string; text: string; html?: string };
export type SendResult = { delivered: boolean; provider: string; messageId?: string; error?: string };

export interface EmailProvider {
  readonly name: string;
  send(message: EmailMessage): Promise<SendResult>;
}

/** Development-only: prints the message to the server log. Refuses to run in production. */
const consoleProvider: EmailProvider = {
  name: "console",
  async send(message) {
    if (process.env.NODE_ENV === "production") return { delivered: false, provider: "console", error: "The console email provider is disabled in production." };
    console.info(`[email:console] to=${message.to} subject="${message.subject}"\n${message.text}`);
    return { delivered: false, provider: "console", error: "Logged only (console provider); no message was transmitted." };
  },
};

/** Generic JSON webhook: POST {to, subject, text, html} with `Authorization: Bearer <EMAIL_WEBHOOK_TOKEN>`. */
const webhookProvider: EmailProvider = {
  name: "webhook",
  async send(message) {
    const url = process.env.EMAIL_WEBHOOK_URL;
    if (!url) return { delivered: false, provider: "webhook", error: "EMAIL_WEBHOOK_URL is not set." };
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", ...(process.env.EMAIL_WEBHOOK_TOKEN ? { authorization: `Bearer ${process.env.EMAIL_WEBHOOK_TOKEN}` } : {}) },
        body: JSON.stringify(message),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      return { delivered: false, provider: "webhook", error: err instanceof Error ? err.message : "Webhook request failed." };
    }
    if (!res.ok) return { delivered: false, provider: "webhook", error: `Webhook responded ${res.status}.` };
    let messageId: string | undefined;
    try {
      const body = (await res.json()) as { id?: unknown; messageId?: unknown };
      if (typeof body.id === "string") messageId = body.id;
      else if (typeof body.messageId === "string") messageId = body.messageId;
    } catch {
      // A provider may answer with an empty body; the 2xx status is the delivery signal.
    }
    return { delivered: true, provider: "webhook", ...(messageId ? { messageId } : {}) };
  },
};

export function getEmailProvider(): EmailProvider | null {
  switch ((process.env.EMAIL_PROVIDER ?? "").toLowerCase()) {
    case "console":
      return consoleProvider;
    case "webhook":
      return webhookProvider;
    default:
      return null;
  }
}

/** Never throws; the result tells the caller whether the message actually left the system. */
export async function sendEmail(message: EmailMessage): Promise<SendResult> {
  const provider = getEmailProvider();
  if (!provider) return { delivered: false, provider: "none", error: "EMAIL_PROVIDER is not configured." };
  try {
    return await provider.send(message);
  } catch (err) {
    return { delivered: false, provider: provider.name, error: err instanceof Error ? err.message : "Unknown email error." };
  }
}
