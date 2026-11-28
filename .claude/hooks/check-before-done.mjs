#!/usr/bin/env node
// Stop hook: before the agent ends its turn with code changes, run typecheck + tests. If either fails,
// block the stop (exit 2) so the agent sees the errors and fixes them before saying "done".
// Only when src/, migrations/ or tests changed vs origin/main; a chat-only turn costs nothing.
// stop_hook_active = we already blocked once this turn; let it stop to avoid a loop.
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
let input = {};
try { input = JSON.parse(readFileSync(0, "utf8") || "{}"); } catch { process.exit(0); }
if (input.stop_hook_active) process.exit(0);
const cwd = input.cwd || process.cwd();
const sh = (c, t = 10_000) => execSync(c, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: t });
let changed = "";
try { changed = sh("git diff --name-only origin/main...HEAD; git status --porcelain | cut -c4-"); } catch { process.exit(0); }
if (!/^(src|migrations|tests?|vitest|tsconfig)/m.test(changed)) process.exit(0);
if (!existsSync(`${cwd}/node_modules`)) process.exit(0); // setup not finished yet
const fails = [];
for (const [name, cmd] of [["typecheck", "npm run -s typecheck"], ["test", "npm test --silent"]]) {
  try { sh(cmd, 180_000); } catch (e) { fails.push(`${name} failed:\n${String((e.stdout || "") + (e.stderr || "")).split("\n").slice(-25).join("\n")}`); }
}
if (fails.length) {
  process.stderr.write(`check-before-done: fix these before finishing (CLAUDE.md: a task is done when tests pass):\n\n${fails.join("\n\n")}\n`);
  process.exit(2);
}
process.exit(0);
