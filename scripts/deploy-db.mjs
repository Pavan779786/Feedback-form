#!/usr/bin/env node
/**
 * Keeps the hosted database in sync during a Netlify build.
 *
 *   - Runs automatically on Netlify (`NETLIFY=true` is injected by Netlify).
 *   - Locally it is a no-op unless you pass `--force` or set `DB_SYNC=1`:
 *       node scripts/deploy-db.mjs --force
 *
 * Steps:
 *   1. Validate DATABASE_URL (and fall back DIRECT_URL to DATABASE_URL).
 *   2. `prisma db push` so the schema exists in the hosted database.
 *   3. Seed demo data once (the seed skips itself if admins already exist).
 *      Set SKIP_SEED=true to disable seeding.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

function loadEnvFile() {
  const file = path.join(root, ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!(m[1] in process.env)) process.env[m[1]] = v;
  }
}
loadEnvFile();

const onNetlify = Boolean(
  process.env.NETLIFY ||
    process.env.NETLIFY_BUILD_BASE ||
    process.env.NETLIFY_SITE_ID ||
    process.env.CONTEXT,
);
const force = process.argv.includes("--force") || process.env.DB_SYNC === "1";

if (!onNetlify && !force) {
  console.log("[db] local build: skipping cloud schema sync + seed (use `npm run db:sync` to run it)");
  process.exit(0);
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error(
    "[db] DATABASE_URL is not set. Add DATABASE_URL (and DIRECT_URL) in Netlify → Site configuration → Environment variables, then redeploy.",
  );
  process.exit(1);
}

const isLocal = /@(localhost|127\.0\.0\.1|\[::1\])(:|\/)/i.test(databaseUrl);
if (isLocal && !process.env.ALLOW_LOCAL_DB_IN_BUILD) {
  console.error(
    "[db] DATABASE_URL points to localhost, which is not reachable from Netlify. Use a hosted PostgreSQL URL (Prisma Postgres / Neon / Supabase).",
  );
  process.exit(1);
}

if (!process.env.DIRECT_URL) {
  console.log("[db] DIRECT_URL is not set — using DATABASE_URL for schema sync.");
  process.env.DIRECT_URL = databaseUrl;
}

function run(label, args) {
  console.log(`[db] ${label}…`);
  const res = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit", env: process.env });
  if (res.status !== 0) {
    console.error(`[db] ${label} failed (exit ${res.status ?? "unknown"}).`);
    process.exit(res.status ?? 1);
  }
}

const prismaCli = path.join(root, "node_modules", "prisma", "build", "index.js");
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");

run("pushing schema to hosted database", [prismaCli, "db", "push", "--skip-generate"]);

if (process.env.SKIP_SEED === "true") {
  console.log("[db] SKIP_SEED=true — skipping seed.");
} else {
  run("seeding database (skipped automatically if already seeded)", [tsxCli, "prisma/seed.ts"]);
}
