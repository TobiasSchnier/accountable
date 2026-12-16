// Stop hook: runs `npm run check:quick` when the coding agent finishes a turn. On a failure it blocks the stop
// once and sends the failing steps back to the agent to fix. When the agent stops again after that block
// (stop_hook_active), it lets the agent stop, so the hook can never loop.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const LINES_PER_STEP = 60;

const input = JSON.parse(readFileSync(0, "utf8"));
if (input.stop_hook_active) process.exit(0);

const root = resolve(import.meta.dirname, "../..");
const run = spawnSync("npm run check:quick 2>&1", {
  cwd: root,
  shell: true,
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
  env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
});
if (run.status === 0) process.exit(0);

// eslint-disable-next-line no-control-regex -- strips the terminal colour codes some tools print anyway
const output = (run.stdout ?? "").replace(/\x1b\[[0-9;]*m/g, "");
const lines = output.split("\n");
const tail = (part) => part.slice(-LINES_PER_STEP).join("\n").trim();

// The runner prints "=== <step> ===" before each step and "FAIL  <step>" in its summary.
const failed = [...output.matchAll(/^FAIL {2}(.+)$/gm)].map((m) => m[1]);
const sections = failed.map((name) => {
  const start = lines.indexOf(`=== ${name} ===`);
  const end = lines.findIndex((line, i) => i > start && /^=== .+ ===$/.test(line));
  return `--- ${name} ---\n${tail(lines.slice(start + 1, end === -1 ? undefined : end))}`;
});

const reason = [
  `npm run check:quick failed (${failed.length ? failed.join(", ") : "no summary"}). Fix this before you stop:`,
  ...(sections.length ? sections : [tail(lines)]),
].join("\n\n");

console.log(JSON.stringify({ decision: "block", reason }));
