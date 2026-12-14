// Runs every test suite, even after one fails, then exits non-zero if any failed.
import { spawnSync } from "node:child_process";

const SUITES = [
  ["Typecheck", "npm run typecheck -w frontend"],
  ["Unit tests (Vitest)", "npm run test:unit"],
  ["API tests (pytest)", "npm run test:api"],
  ["End-to-end tests (Playwright)", "npm run test:e2e"],
];

const results = SUITES.map(([name, command]) => {
  console.log(`\n=== ${name} ===\n`);
  const { status } = spawnSync(command, { stdio: "inherit", shell: true });
  return { name, passed: status === 0 };
});

console.log("\n=== Summary ===");
for (const { name, passed } of results) console.log(`${passed ? "PASS" : "FAIL"}  ${name}`);
const failed = results.filter((r) => !r.passed).length;
console.log(failed ? `\n${failed} of ${results.length} failed.` : `\nAll ${results.length} passed.`);
process.exit(failed ? 1 : 0);
