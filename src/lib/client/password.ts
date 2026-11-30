// Password rules for the browser. Mirrors `assessPasswordStrength` in
// `src/lib/auth/password` (which imports node:crypto and cannot be bundled for
// the client) plus the "do not use your email" check from the register service.

export interface PasswordRule {
  key: string;
  label: string;
  test: (password: string, email: string) => boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
  { key: "length", label: "At least 10 characters", test: (p) => p.length >= 10 },
  { key: "lower", label: "A lowercase letter", test: (p) => /[a-z]/.test(p) },
  { key: "upper", label: "An uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { key: "digit", label: "A number", test: (p) => /\d/.test(p) },
  { key: "symbol", label: "A symbol", test: (p) => /[^A-Za-z0-9]/.test(p) },
  { key: "common", label: "Not a common password", test: (p) => !/^(password|qwerty|letmein|iloveyou|admin|zirah)/i.test(p) },
  {
    key: "email",
    label: "Does not contain your email name",
    test: (p, email) => {
      const local = email.split("@")[0] ?? "";
      return local.length < 4 || !p.toLowerCase().includes(local.toLowerCase());
    },
  },
];

export interface PasswordAssessment {
  ok: boolean;
  /** Rules that are not met yet. */
  failed: PasswordRule[];
  /** Rough strength for a meter: 0–4. */
  score: number;
}

export function assessPassword(password: string, email = ""): PasswordAssessment {
  const failed = PASSWORD_RULES.filter((rule) => !rule.test(password, email));
  const met = PASSWORD_RULES.length - failed.length;
  // Score only counts when something has been typed; short passwords cap at 1.
  const score = password.length === 0 ? 0 : password.length < 8 ? Math.min(1, met) : Math.round((met / PASSWORD_RULES.length) * 4);
  return { ok: failed.length === 0, failed, score };
}

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
