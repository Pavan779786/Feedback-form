#!/usr/bin/env node
/**
 * Keeps Next.js build output hydrated on Windows.
 *
 * When the project lives inside OneDrive, Files On-Demand may dehydrate files
 * in `.next` into cloud placeholders. Node's `readlink` then fails with EINVAL
 * while Next cleans/traces the build directory, aborting the build. Pinning the
 * folder (`attrib +P`) asks OneDrive to always keep these files on disk.
 *
 * No-op on macOS/Linux and on Windows machines without OneDrive.
 */
import fs from "node:fs";
import { execFileSync } from "node:child_process";

if (process.platform === "win32") {
  try {
    fs.mkdirSync(".next", { recursive: true });
    execFileSync("attrib", ["+P", "/S", "/D", ".next"], { stdio: "ignore" });
  } catch {
    // Pinning is best-effort; builds still work when OneDrive is not involved.
  }
}
