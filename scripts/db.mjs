#!/usr/bin/env node
// Local development PostgreSQL runner using the binaries shipped with embedded-postgres.
// Data lives on E: (configurable with PG_DATA_DIR). Never used in production.
import { spawnSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(here, "..");

const PLATFORM_DIR = process.platform === "win32" ? "windows-x64" : `${process.platform}-${process.arch}`;
const EXE = process.platform === "win32" ? ".exe" : "";
const BIN = resolve(appRoot, "node_modules/@embedded-postgres", PLATFORM_DIR, "native/bin");
const PG_CTL = resolve(BIN, `pg_ctl${EXE}`);
const INITDB = resolve(BIN, `initdb${EXE}`);

const envPath = resolve(appRoot, ".env");
const existingEnv = existsSync(envPath) ? readFileSync(envPath, "utf8") : "";
const envGet = (key) => (existingEnv.match(new RegExp(`^${key}=(.*)$`, "m")) || [])[1];

const DATA_DIR = process.env.PG_DATA_DIR || envGet("PG_DATA_DIR") || resolve(appRoot, "..", ".pgdata");
const PORT = Number(process.env.PG_PORT || envGet("PG_PORT") || 5433);
const USER = "postgres";
const LISTEN = "127.0.0.1,::1";
const DB = envGet("PG_DATABASE") || "postgres";
const APPNAME = envGet("APP_NAME") || "zirah-academy";
const SECRET_FILE = resolve(appRoot, ".pg-init-pw.tmp");

function readEnvValue(key) {
  const m = existingEnv.match(new RegExp(`^${key}=(.*)$`, "m"));
  return m ? m[1].trim() : undefined;
}

function ensurePassword() {
  let pw = readEnvValue("PG_PASSWORD");
  if (pw) return pw;
  pw = randomBytes(18).toString("base64url");
  writeFileSync(envPath, `${existingEnv}${existingEnv.endsWith("\n") || !existingEnv ? "" : "\n"}PG_PASSWORD=${pw}\nDATABASE_URL="postgresql://${USER}:${pw}@localhost:${PORT}/${DB}?schema=public"\nPG_DATA_DIR=${DATA_DIR.replace(/\\/g, "/")}\nPG_PORT=${PORT}\n`, "utf8");
  return pw;
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: "utf8", windowsHide: true });
  if (r.status !== 0) {
    console.error(r.stdout || "", r.stderr || "");
    process.exit(r.status ?? 1);
  }
  return (r.stdout || "") + (r.stderr || "");
}

function start() {
  const pw = ensurePassword();
  if (!existsSync(resolve(DATA_DIR, "PG_VERSION"))) {
    mkdirSync(DATA_DIR, { recursive: true });
    writeFileSync(SECRET_FILE, `${pw}\n`, "utf8"); // read by initdb, removed below
    console.log(`Initialising PostgreSQL cluster in ${DATA_DIR} ...`);
    try {
      run(INITDB, ["-D", DATA_DIR, "-U", USER, `--pwfile=${SECRET_FILE}`, "--auth=scram-sha-256", "-E", "UTF8", "--locale=C"]);
    } finally {
      rmSync(SECRET_FILE, { force: true });
    }
    const confPath = resolve(DATA_DIR, "postgresql.conf");
    writeFileSync(confPath, readFileSync(confPath, "utf8") + `\nlisten_addresses = '${LISTEN}'\nport = ${PORT}\n`, "utf8");
  }
  // Hosts that resolve `localhost` to ::1 first would otherwise fail to connect to an IPv4-only server.
  const confPath = resolve(DATA_DIR, "postgresql.conf");
  const conf = readFileSync(confPath, "utf8");
  if (!conf.includes(`listen_addresses = '${LISTEN}'`)) {
    writeFileSync(confPath, conf.replace(/^\s*listen_addresses\s*=.*$/m, `listen_addresses = '${LISTEN}'`), "utf8");
  }
  const status = spawnSync(PG_CTL, ["-D", DATA_DIR, "status"], { encoding: "utf8" });
  if (status.status === 0) {
    console.log(`PostgreSQL already running (port ${PORT}).`);
    return;
  }
  // Detach stdio so the server does not keep the calling shell open on Windows.
  const child = spawn(PG_CTL, ["-D", DATA_DIR, "-l", resolve(DATA_DIR, "server.log"), "-w", "-t", "60", "start"], { stdio: "ignore", windowsHide: true });
  child.unref();
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const s = spawnSync(PG_CTL, ["-D", DATA_DIR, "status"], { encoding: "utf8", windowsHide: true });
    if (s.status === 0) break;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  }
  const s = spawnSync(PG_CTL, ["-D", DATA_DIR, "status"], { encoding: "utf8", windowsHide: true });
  if (s.status !== 0) {
    console.error("PostgreSQL failed to start. Last log lines:");
    try { console.error(readFileSync(resolve(DATA_DIR, "server.log"), "utf8").split("\n").slice(-10).join("\n")); } catch {}
    process.exit(1);
  }
  console.log(`PostgreSQL started: postgresql://${USER}:***@127.0.0.1:${PORT}/${DB}  (data: ${DATA_DIR})`);
}

function stop() {
  if (!existsSync(resolve(DATA_DIR, "PG_VERSION"))) {
    console.log("No cluster initialised; nothing to stop.");
    return;
  }
  run(PG_CTL, ["-D", DATA_DIR, "-m", "fast", "-w", "stop"]);
  console.log("PostgreSQL stopped.");
}

const cmd = process.argv[2];
if (cmd === "start") start();
else if (cmd === "stop") stop();
else if (cmd === "status") console.log(spawnSync(PG_CTL, ["-D", DATA_DIR, "status"], { encoding: "utf8" }).stdout || "stopped");
else {
  console.log("Usage: node scripts/db.mjs <start|stop|status>");
  process.exit(1);
}
