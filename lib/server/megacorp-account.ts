import "server-only";
import { randomInt, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { redis } from "../redis";
import { deliver } from "./mail";

/**
 * OmniCorp candidate accounts — the Site 01 login wall. Register with any email
 * (use a burner inbox), verify the emailed code, then sign in. Real scraping
 * obstacle: account creation + email verification + authenticated session.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function pendingKey(email: string) {
  return `mcacct:pending:${email.toLowerCase()}`;
}
function acctKey(email: string) {
  return `mcacct:${email.toLowerCase()}`;
}

function hashPassword(password: string, salt = randomBytes(16).toString("hex")): string {
  const h = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${h}`;
}
function verifyPassword(password: string, stored: string): boolean {
  const [salt, h] = stored.split(":");
  if (!salt || !h) return false;
  const a = Buffer.from(h, "hex");
  const b = scryptSync(password, salt, 32);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type AccountResult = { ok: boolean; error?: string };

/** Step 1: register → email a verification code. */
export async function registerAccount(email: string, password: string): Promise<AccountResult> {
  email = email.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: "A valid email is required (any burner works)." };
  if (password.length < 6) return { ok: false, error: "Password must be at least 6 characters." };
  if (await redis.exists(acctKey(email))) return { ok: false, error: "An account with that email already exists — just sign in." };

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await redis.set(pendingKey(email), JSON.stringify({ code, passwordHash: hashPassword(password) }), { ex: 900 });
  await deliver(
    email,
    "Verify your OmniCorp candidate account",
    `Welcome to OmniCorp Talent.\n\nYour verification code is: ${code}\n\n` +
      `Enter it to activate your candidate account (valid 15 minutes), then sign in to view open requisitions.\n\n— OmniCorp Talent Division`
  );
  return { ok: true };
}

/** Step 2: verify the emailed code → activate the account. */
export async function verifyAccount(email: string, code: string): Promise<AccountResult> {
  email = email.trim().toLowerCase();
  const raw = await redis.get<string>(pendingKey(email));
  if (!raw) return { ok: false, error: "No pending verification (or it expired). Register again." };
  const pending = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (pending.code !== String(code).trim()) return { ok: false, error: "Incorrect code." };
  await redis.set(acctKey(email), JSON.stringify({ passwordHash: pending.passwordHash, createdAt: Date.now() }));
  await redis.del(pendingKey(email));
  return { ok: true };
}

/** Step 3: sign in. */
export async function loginAccount(email: string, password: string): Promise<AccountResult> {
  email = email.trim().toLowerCase();
  const raw = await redis.get<string>(acctKey(email));
  if (!raw) return { ok: false, error: "No such account — register and verify first." };
  const acct = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (!verifyPassword(password, acct.passwordHash)) return { ok: false, error: "Incorrect email or password." };
  return { ok: true };
}
