import "server-only";
import nodemailer from "nodemailer";
import { redis } from "../redis";

/**
 * Email delivery for the OmniCorp account/login wall (Site 01).
 *
 * Two modes:
 *  - **Real SMTP** (when SMTP_HOST/SMTP_USER/SMTP_PASS are set, e.g. a Gmail app
 *    password): sends a real verification email to whatever address the
 *    participant entered — so they use any online burner inbox (mailinator,
 *    temp-mail, …) to read the code. This is the talk's "burner email to bypass
 *    registration" technique with a real external flow.
 *  - **Self-hosted inbox** (no SMTP configured): nodemailer renders the message
 *    and we drop it into a per-address inbox in Redis (`GET /api/mail/inbox`),
 *    so local/demo deployments still work for free with no setup.
 */

const FROM = process.env.SMTP_FROM ?? "OmniCorp Talent <no-reply@omnicorp.example>";
const INBOX_CAP = 20;

function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function inboxKey(address: string): string {
  return `inbox:${address.trim().toLowerCase()}`;
}

export type MailMessage = { from: string; to: string; subject: string; text: string; date: string };

export async function deliver(address: string, subject: string, text: string): Promise<void> {
  if (smtpConfigured()) {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === "1",
      auth: { user: process.env.SMTP_USER!, pass: process.env.SMTP_PASS! },
    });
    await transport.sendMail({ from: FROM, to: address, subject, text });
    return; // real external delivery — read it in your burner inbox
  }

  // Fallback: render + store in the self-hosted inbox.
  const render = nodemailer.createTransport({ jsonTransport: true });
  await render.sendMail({ from: FROM, to: address, subject, text });
  const msg: MailMessage = { from: FROM, to: address, subject, text, date: new Date().toISOString() };
  const key = inboxKey(address);
  await redis.lpush(key, JSON.stringify(msg));
  await redis.ltrim(key, 0, INBOX_CAP - 1);
  await redis.expire(key, 3600);
}

export async function getInbox(address: string): Promise<MailMessage[]> {
  const raw = await redis.lrange(inboxKey(address), 0, -1);
  return raw.map((r) => (typeof r === "string" ? JSON.parse(r) : r) as MailMessage);
}

export const usingRealEmail = smtpConfigured;
