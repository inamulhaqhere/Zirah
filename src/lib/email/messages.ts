// Transactional messages for the enrollment lifecycle. Every send is best-effort: a mail
// failure is logged and never rolls back the enrollment, payment or certificate it describes.
import { sendEmail, type SendResult } from "@/lib/email";
import { logEvent } from "@/lib/observability/logger";

const BRAND = "ZIRAH Academy";
const FOOTER = "ZIRAH Academy · This message was sent because you have an account on zirahacademy.vercel.app.";

function siteUrl(path: string): string {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://zirahacademy.vercel.app").replace(/\/$/, "");
  return `${base}${path}`;
}

function wrap(heading: string, lines: string[], cta: { label: string; href: string }): string {
  const body = lines.map((l) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#3f3a31">${l}</p>`).join("");
  return `<!doctype html><html><body style="margin:0;background:#f6f4ef;padding:24px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border:1px solid #e2ddd2;border-radius:14px">
      <tr><td style="padding:28px">
        <p style="margin:0 0 18px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#8a8273">${BRAND}</p>
        <h1 style="margin:0 0 16px;font-size:21px;line-height:1.3;color:#1c1b18">${heading}</h1>
        ${body}
        <p style="margin:22px 0 0"><a href="${cta.href}" style="background:#1c1b18;color:#fff;text-decoration:none;padding:11px 20px;border-radius:9px;font-size:14px;font-weight:600;display:inline-block">${cta.label}</a></p>
      </td></tr>
    </table>
    <p style="max-width:560px;margin:16px auto 0;font-size:11px;line-height:1.6;color:#8a8273;text-align:center">${FOOTER}</p>
  </td></tr></table></body></html>`;
}

async function deliver(to: string, event: string, subject: string, text: string, html: string): Promise<SendResult> {
  const result = await sendEmail({ to, subject, text, html });
  if (!result.delivered) logEvent("warn", "email.not_delivered", { event, to, provider: result.provider, error: result.error });
  return result;
}

export async function sendEnrollmentEmail(input: {
  to: string;
  firstName: string;
  courseTitle: string;
  paid: boolean;
  amount?: string;
}): Promise<SendResult> {
  const { to, firstName, courseTitle, paid, amount } = input;
  const href = siteUrl(paid ? "/portal/student/payments" : "/portal/student/courses");
  const subject = paid ? `Finish your enrollment in ${courseTitle}` : `You are enrolled in ${courseTitle}`;
  const text = paid
    ? `Hi ${firstName},\n\nYour seat in ${courseTitle} is saved. Submit your bank-transfer receipt${amount ? ` for ${amount}` : ""} and the academic team will activate the course.\n\n${href}\n\n${FOOTER}`
    : `Hi ${firstName},\n\nYou are enrolled in ${courseTitle}. Open My Courses to start learning.\n\n${href}\n\n${FOOTER}`;
  const html = wrap(
    paid ? `Finish your enrollment in ${courseTitle}` : `You are enrolled in ${courseTitle}`,
    paid
      ? [
          `Hi ${firstName},`,
          `Your seat in <strong>${courseTitle}</strong> is saved. Submit your bank-transfer receipt${amount ? ` for <strong>${amount}</strong>` : ""} and the academic team will activate the course.`,
        ]
      : [`Hi ${firstName},`, `You are enrolled in <strong>${courseTitle}</strong>. Open My Courses to start learning.`],
    { label: paid ? "Submit payment" : "Open My Courses", href },
  );
  return deliver(to, "enrollment.created", subject, text, html);
}

export async function sendPaymentReceivedEmail(input: {
  to: string;
  firstName: string;
  courseTitle: string;
  amount: string;
}): Promise<SendResult> {
  const { to, firstName, courseTitle, amount } = input;
  const href = siteUrl("/portal/student/courses");
  const subject = `Payment received — ${courseTitle} is active`;
  const text = `Hi ${firstName},\n\nWe received your payment of ${amount} for ${courseTitle}. Your enrollment is now active.\n\n${href}\n\n${FOOTER}`;
  const html = wrap(
    "Payment received",
    [`Hi ${firstName},`, `We received your payment of <strong>${amount}</strong> for <strong>${courseTitle}</strong>. Your enrollment is now active.`],
    { label: "Open My Courses", href },
  );
  return deliver(to, "payment.verified", subject, text, html);
}

export async function sendPaymentReminderEmail(input: {
  to: string;
  firstName: string;
  courseTitle: string;
  amount: string;
}): Promise<SendResult> {
  const { to, firstName, courseTitle, amount } = input;
  const href = siteUrl("/portal/student/payments");
  const subject = `Payment pending — ${courseTitle}`;
  const text = `Hi ${firstName},\n\n${amount} is still due for ${courseTitle}. You can pay online from your payments page, or upload a bank-transfer receipt as before.\n\n${href}\n\n${FOOTER}`;
  const html = wrap(
    "A payment is still pending",
    [
      `Hi ${firstName},`,
      `<strong>${amount}</strong> is still due for <strong>${courseTitle}</strong>.`,
      "You can pay online from your payments page, or upload a bank-transfer receipt as before.",
    ],
    { label: "Open payments", href },
  );
  return deliver(to, "payment.reminder", subject, text, html);
}

export async function sendGradedEmail(input: {
  to: string;
  firstName: string;
  assignmentTitle: string;
  courseTitle: string;
  score: string;
  feedback?: string | null;
}): Promise<SendResult> {
  const { to, firstName, assignmentTitle, courseTitle, score, feedback } = input;
  const href = siteUrl("/portal/student/assignments");
  const subject = `Graded: ${assignmentTitle} — ${score}`;
  const lines = [`Your work on <strong>${assignmentTitle}</strong> (${courseTitle}) has been marked: <strong>${score}</strong>.`];
  if (feedback) lines.push(`Feedback: ${feedback}`);
  const text = `Hi ${firstName},\n\n${assignmentTitle} (${courseTitle}) has been marked: ${score}.${feedback ? `\n\nFeedback: ${feedback}` : ""}\n\n${href}\n\n${FOOTER}`;
  return deliver(to, "assignment.graded", subject, text, wrap("Your work has been marked", [`Hi ${firstName},`, ...lines], { label: "View feedback", href }));
}

export async function sendCertificateEmail(input: {
  to: string;
  firstName: string;
  courseTitle: string;
  certificateId: string;
}): Promise<SendResult> {
  const { to, firstName, courseTitle, certificateId } = input;
  const href = siteUrl("/portal/student/certificates");
  const subject = `Your certificate for ${courseTitle} is ready`;
  const text = `Hi ${firstName},\n\nYour certificate for ${courseTitle} has been issued (${certificateId}).\n\n${href}\n\n${FOOTER}`;
  const html = wrap(
    "Your certificate is ready",
    [`Hi ${firstName},`, `Your certificate for <strong>${courseTitle}</strong> has been issued.`, `Certificate ID: <strong>${certificateId}</strong>`],
    { label: "View certificate", href },
  );
  return deliver(to, "certificate.issued", subject, text, html);
}
