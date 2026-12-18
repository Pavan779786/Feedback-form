#!/usr/bin/env node
/**
 * Local PostgreSQL controller (embedded-postgres).
 *
 *   node scripts/db.mjs serve    -> start PostgreSQL and stay alive (foreground)
 *   node scripts/db.mjs ensure   -> make sure PostgreSQL is reachable, start it detached if not
 *   node scripts/db.mjs stop     -> stop the running cluster
 *   node scripts/db.mjs status   -> print connection status
 */
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import net from "node:net";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

function loadEnv() {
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
loadEnv();

const PORT = Number(process.env.PG_PORT || 5433);
const USER = process.env.PG_USER || "postgres";
const PASSWORD = process.env.PG_PASSWORD || "pavanfeedback";
const DATABASE = process.env.PG_DATABASE || "pavan_feedback";
const dataDir = path.join(root, ".pgdata");
const logFile = path.join(root, ".pgdata.log");

function portOpen(port, timeout = 800) {
  return new Promise((resolve) => {
    const sock = net.connect({ host: "127.0.0.1", port });
    const done = (ok) => {
      sock.destroy();
      resolve(ok);
    };
    sock.setTimeout(timeout);
    sock.once("connect", () => done(true));
    sock.once("timeout", () => done(false));
    sock.once("error", () => done(false));
  });
}

function findPgBin() {
  const candidates = [
    "node_modules/@embedded-postgres/windows-x64/native/bin",
    "node_modules/@embedded-postgres/windows-x64/native",
    "node_modules/@embedded-postgres/linux-x64/native/bin",
    "node_modules/@embedded-postgres/linux-x64/native",
    "node_modules/@embedded-postgres/darwin-arm64/native/bin",
    "node_modules/@embedded-postgres/darwin-arm64/native",
    "node_modules/@embedded-postgres/darwin-x64/native/bin",
    "node_modules/@embedded-postgres/darwin-x64/native",
  ];
  for (const c of candidates) {
    const dir = path.join(root, c);
    if (fs.existsSync(dir) && fs.readdirSync(dir).some((f) => f.startsWith("pg_ctl"))) return dir;
  }
  return null;
}

async function waitForPort(ms = 45000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    if (await portOpen(PORT)) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function ensureDatabaseExists() {
  const { default: pg } = await import("pg");
  const client = new pg.Client({
    host: "127.0.0.1",
    port: PORT,
    user: USER,
    password: PASSWORD,
    database: "postgres",
  });
  await client.connect();
  const res = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [DATABASE]);
  if (res.rowCount === 0) {
    await client.query(`CREATE DATABASE "${DATABASE.replace(/"/g, "")}"`);
    console.log(`[db] created database ${DATABASE}`);
  }
  await client.end();
}

async function serve() {
  if (await portOpen(PORT)) {
    console.log(`[db] PostgreSQL already running on 127.0.0.1:${PORT}`);
    // keep the process alive so callers can rely on it
    await new Promise(() => {});
    return;
  }
  const { default: EmbeddedPostgres } = await import("embedded-postgres");
  const firstRun = !fs.existsSync(path.join(dataDir, "PG_VERSION"));
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: USER,
    password: PASSWORD,
    port: PORT,
    persistent: true,
    autoRehydrateSymlinks: true,
  });
  if (firstRun) {
    console.log("[db] initialising new PostgreSQL cluster…");
    await pg.initialise();
  }
  await pg.start();
  console.log(`[db] PostgreSQL started on 127.0.0.1:${PORT}`);
  await ensureDatabaseExists();
  console.log(`[db] ready (database: ${DATABASE})`);

  const shutdown = async () => {
    try {
      await pg.stop();
    } catch {}
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  await new Promise(() => {});
}

async function ensure() {
  if (await portOpen(PORT)) {
    console.log(`[db] already running on 127.0.0.1:${PORT}`);
    return;
  }
  console.log("[db] starting embedded PostgreSQL in the background…");
  const out = fs.openSync(logFile, "a");
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "serve"], {
    cwd: root,
    detached: true,
    stdio: ["ignore", out, out],
    windowsHide: true,
  });
  child.unref();
  const ok = await waitForPort();
  if (!ok) {
    console.error("[db] failed to start. See .pgdata.log");
    if (fs.existsSync(logFile)) console.error(fs.readFileSync(logFile, "utf8").slice(-3000));
    process.exit(1);
  }
  // give the database-creation step a moment
  await new Promise((r) => setTimeout(r, 900));
  console.log(`[db] running on 127.0.0.1:${PORT}`);
}

async function stop() {
  if (!(await portOpen(PORT))) {
    console.log("[db] not running");
    return;
  }
  const bin = findPgBin();
  const ctl = bin ? path.join(bin, process.platform === "win32" ? "pg_ctl.exe" : "pg_ctl") : null;
  if (ctl && fs.existsSync(ctl)) {
    const r = spawnSync(ctl, ["stop", "-D", dataDir, "-m", "fast", "-w"], { stdio: "inherit" });
    if (r.status === 0) {
      console.log("[db] stopped");
      return;
    }
  }
  // fallback: kill pid from postmaster.pid
  const pidFile = path.join(dataDir, "postmaster.pid");
  if (fs.existsSync(pidFile)) {
    const pid = Number(fs.readFileSync(pidFile, "utf8").split(/\r?\n/)[0]);
    if (pid) {
      try {
        process.kill(pid);
        console.log(`[db] sent terminate to pid ${pid}`);
      } catch (e) {
        console.error("[db] could not stop:", e.message);
      }
    }
  }
}

const cmd = process.argv[2] || "status";
if (cmd === "serve" || cmd === "up") await serve();
else if (cmd === "ensure") await ensure();
else if (cmd === "stop") await stop();
else if (cmd === "status") {
  const ok = await portOpen(PORT);
  console.log(ok ? `[db] running on 127.0.0.1:${PORT}` : "[db] not running");
  process.exit(ok ? 0 : 1);
} else {
  console.log("Usage: node scripts/db.mjs <serve|ensure|stop|status>");
}
