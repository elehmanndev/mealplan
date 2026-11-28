#!/usr/bin/env node
// PreToolUse guard (Edit|Write|MultiEdit): migrations in migrations/ are append-only. A file that is already on
// origin/main has been (or will be) applied on deploy, so editing it changes nothing in the live DB
// and breaks fresh installs. Schema changes go in a new numbered file.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
{
  const raw = readFileSync(0, "utf8");
  let fp = "", cwd = process.cwd();
  try { const j = JSON.parse(raw); fp = j.tool_input?.file_path ?? ""; cwd = j.cwd ?? cwd; } catch { process.exit(0); }
  const norm = fp.replace(/\\/g, "/");
  if (!norm.includes("/migrations/") || !norm.endsWith(".sql")) process.exit(0);
  const run = (...a) => { try { return execFileSync("git", a, { cwd: path.dirname(fp), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 5000 }).trim(); } catch { return ""; } };
  const top = run("rev-parse", "--show-toplevel");
  if (!top) process.exit(0);
  const rel = path.relative(top, fp);
  if (run("-C", top, "ls-tree", "--name-only", "origin/main", "--", rel)) {
    process.stderr.write(`migration-guard: ${rel} is already on main, so it has been applied. Never edit an applied migration: add a new file with the next number in migrations/ instead.\n`);
    process.exit(2);
  }
  process.exit(0);
}
