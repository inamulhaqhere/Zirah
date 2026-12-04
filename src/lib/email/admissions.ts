import { sendEmail } from "@/lib/email";
import type { SendResult } from "@/lib/email";
import { logEvent } from "@/lib/observability/logger";

const FOOTER = "ZIRAH Academy · Online admissions";
const BRAND = "ZIRAH Academy";

function siteUrl(path: string): string {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://zirahacademy.vercel.app").replace(/\/$/, "");
  return `${base}${path}`;
}

function wrap(heading: string, lines: string[], cta: { label: string; href: string }, extra = ""): string {
  const body = lines.map((l) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#3f3a31">${l}</p>`).join("");
  return `<!doctype html><html><body style="margin:0;background:#f6f4ef;padding:24px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border:1px solid #e2ddd2;border-radius:14px">
      <tr><td style="padding:28px">
        <p style="margin:0 0 18px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#8a8273">${BRAND}</p>
        <h1 style="margin:0 0 16px;font-size:21px;line-height:1.3;color:#1c1b18">${heading}</h1>
        ${body}
        ${extra}
        <p style="margin:22px 0 0"><a href="${cta.href}" style="background:#1f6f5c;color:#fff;text-decoration:none;padding:11px 20px;border-radius:9px;font-size:14px;font-weight:600;display:inline-block">${cta.label}</a></p>
      </td></tr>
    </table>
    <p style="max-width:560px;margin:16px auto 0;font-size:11px;line-height:1.6;color:#8a8273;text-align:center">${FOOTER}</p>
  </td></tr></table>
</body></html>`;
}

async function deliver(to: string, event: string, subject: string, text: string, html: string): Promise<SendResult> {
  const result = await sendEmail({ to, subject, text, html });
  if (!result.delivered) logEvent("warn", "email.not_delivered", { event, to, provider: result.provider, error: result.error });
  return result;
}

export async function sendApplicationReceivedEmail(input: {
  to: string;
  firstName: string;
  reference: string;
  courseTitle: string;
  token: string;
}): Promise<SendResult> {
  const { to, firstName, reference, courseTitle, token } = input;
  const href = siteUrl(`/apply/${encodeURIComponent(reference)}?token=${encodeURIComponent(token)}`);
  const subject = `Application received — ${reference}`;
  const lines = [
    `We received your application for <strong>${courseTitle}</strong>. Your reference is <strong>${reference}</strong>.`,
    "A mentor team reviews applications within three working days. You can reopen your application from the link below at any time.",
  ];
  const text = `Hi ${firstName},\n\nWe received your application for ${courseTitle}. Your reference is ${reference}.\n\nA mentor team reviews applications within three working days. Keep this email — the link reopens your application from any device.\n\n${href}\n\n${FOOTER}`;
  return deliver(to, "application.received", subject, text, wrap("Your application is in", [`Hi ${firstName},`, ...lines], { label: "View application status", href }));
}

export async function sendDocumentsRequestEmail(input: {
  to: string;
  firstName: string;
  reference: string;
  courseTitle: string;
  missing: string[];
  token: string;
}): Promise<SendResult> {
  const { to, firstName, reference, courseTitle, missing, token } = input;
  const href = siteUrl(`/apply/${encodeURIComponent(reference)}?token=${encodeURIComponent(token)}`);
  const list = missing.join(", ");
  const subject = `Documents we still need — ${reference}`;
  const lines = [
    `Your application for <strong>${courseTitle}</strong> is with the mentor team, but some documents are still missing:`,
    `<strong>${list}</strong>`,
    "Open the link below and upload them. PDF, JPG, PNG or WebP, up to 5 MB each. Nothing else in your application needs re-filling.",
  ];
  const text = `Hi ${firstName},\n\nYour application for ${courseTitle} is with the mentor team, but some documents are still missing:\n\n${list}\n\nOpen this link and upload them. PDF, JPG, PNG or WebP, up to 5 MB each; nothing else needs re-filling.\n\n${href}\n\n${FOOTER}`;
  return deliver(to, "application.documents_requested", subject, text, wrap("Documents still needed", [`Hi ${firstName},`, ...lines], { label: "Upload the missing documents", href }));
}

export async function sendApplicationDecisionEmail(input: {
  to: string;
  firstName: string;
  reference: string;
  status: "UNDER_REVIEW" | "WAITLISTED" | "ADMITTED" | "DECLINED";
  courseTitle: string;
  note?: string | null;
  /** Receiving accounts, included only on the admission email: the fee is paid after an offer. */
  accounts?: Array<{ label: string; bankName: string; accountTitle: string; accountNumber: string; currency: string; instructions: string }>;
}): Promise<SendResult> {
  const { to, firstName, reference, status, courseTitle, note, accounts = [] } = input;
  const href = siteUrl("/apply/status");
  const copy: Record<typeof status, { subject: string; heading: string; line: string }> = {
    UNDER_REVIEW: {
      subject: `Your application is under review — ${reference}`,
      heading: "Your application is under review",
      line: `Our admissions team is reading your application for <strong>${courseTitle}</strong>.`,
    },
    WAITLISTED: {
      subject: `You are on the waitlist — ${reference}`,
      heading: "You are on the waitlist",
      line: `Your application for <strong>${courseTitle}</strong> is strong, but this cohort is full. We will contact you as soon as a seat opens.`,
    },
    ADMITTED: {
      subject: `Congratulations — you are admitted to ${courseTitle}`,
      heading: "You are admitted",
      line: `Welcome to ZIRAH Academy. You have been admitted to <strong>${courseTitle}</strong>. Our team will send your login and next steps shortly.`,
    },
    DECLINED: {
      subject: `Your application — ${reference}`,
      heading: "An update on your application",
      line: `Thank you for applying to <strong>${courseTitle}</strong>. We are not able to offer a seat in this cohort.`,
    },
  };
  const c = copy[status];
  const noteLine = note ? `<br><br><em>Note from the team:</em> ${note}` : "";
  const accountLines =
    status === "ADMITTED" && accounts.length
      ? accounts.map(
          (a) =>
            `<strong>${a.label}</strong> — ${a.bankName}, ${a.accountTitle}, ${a.accountNumber} (${a.currency})${a.instructions ? ` · ${a.instructions}` : ""}`,
        )
      : [];
  const accountBlock = accountLines.length
    ? `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#3f3a31">Pay the fee only into these accounts. ZIRAH never asks for a transfer to any account not listed here.</p>` +
      accountLines.map((l) => `<p style="margin:0 0 6px;font-size:14px;line-height:1.5;color:#1c1b18">${l}</p>`).join("")
    : "";
  const textAccounts = accountLines.length ? `\n\nPay the fee only into these accounts:\n${accountLines.map((l) => `- ${l.replace(/<[^>]+>/g, "")}`).join("\n")}\nZIRAH never asks for a transfer to any account not listed here.` : "";
  const text = `Hi ${firstName},\n\n${c.heading}. Reference: ${reference}.${note ? `\n\nNote from the team: ${note}` : ""}${textAccounts}\n\n${href}\n\n${FOOTER}`;
  return deliver(to, `application.${status.toLowerCase()}`, c.subject, text, wrap(c.heading, [`Hi ${firstName},`, c.line + noteLine], { label: "Check application status", href }, accountBlock));
}
