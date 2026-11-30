// Vitest setup: loads the project's .env so integration tests reach the same local database as the app.
// Values are read into process.env only — they are never printed, logged or asserted on.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";

const envFile = join(process.cwd(), ".env");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) continue;
    // Real environment variables take precedence over the file.
    process.env[match[1]] ??= match[2].replace(/^(["'])(.*)\1$/, "$2");
  }
}

const LOCAL_HOSTS = ["127.0.0.1", "localhost", "::1"];
const databaseUrl = process.env.DATABASE_URL;
const host = databaseUrl ? new URL(databaseUrl).hostname : null;

// The suites create and remove users and settings, so they must never point at a shared or production database.
if (!host || !LOCAL_HOSTS.includes(host)) {
  throw new Error(
    "Integration tests need DATABASE_URL pointing at a local database (127.0.0.1/localhost). " +
      "Nothing was executed. Copy .env.example to .env and run `npm run db:migrate` first.",
  );
}
