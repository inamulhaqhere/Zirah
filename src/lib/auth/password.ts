// Password hashing with Node's scrypt (N=16384, r=8, p=1). Format: scrypt$N$r$p$salt$hash (base64url).
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password.normalize("NFKC"), salt, KEYLEN, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [algo, nStr, rStr, pStr, saltB64, hashB64] = stored.split("$");
    if (algo !== "scrypt") return false;
    const salt = Buffer.from(saltB64, "base64url");
    const expected = Buffer.from(hashB64, "base64url");
    const actual = scryptSync(password.normalize("NFKC"), salt, expected.length, { N: Number(nStr), r: Number(rStr), p: Number(pStr), maxmem: 64 * 1024 * 1024 });
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/** Minimum policy: 10+ chars, upper, lower, digit, symbol; rejects common weak choices. */
export function assessPasswordStrength(password: string): { ok: boolean; issues: string[] } {
  const issues: string[] = [];
  if (password.length < 10) issues.push("Use at least 10 characters.");
  if (!/[a-z]/.test(password)) issues.push("Include a lowercase letter.");
  if (!/[A-Z]/.test(password)) issues.push("Include an uppercase letter.");
  if (!/\d/.test(password)) issues.push("Include a number.");
  if (!/[^A-Za-z0-9]/.test(password)) issues.push("Include a symbol.");
  if (/^(password|qwerty|letmein|iloveyou|admin|zirah)/i.test(password)) issues.push("That password is too common.");
  return { ok: issues.length === 0, issues };
}
