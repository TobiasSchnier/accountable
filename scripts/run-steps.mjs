// Runs each step in turn, even after one fails, prints a PASS/FAIL summary and exits non-zero if any failed.
import { spawnSync } from "node:child_process";

export const TEST_STEPS = [
  ["Typecheck (tsc)", "npm run typecheck -w frontend"],
  ["Unit tests (Vitest, 80% coverage)", "npm run test:unit"],
  ["API tests (pytest, 80% coverage)", "npm run test:api"],
  ["End-to-end tests (Playwright)", "npm run test:e2e"],
];

export function runSteps(steps) {
  const results = steps.map(([name, command]) => {
    console.log(`\n=== ${name} ===\n`);
    const { status } = spawnSync(command, { stdio: "inherit", shell: true });
    return { name, passed: status === 0 };
  });

  console.log("\n=== Summary ===");
  for (const { name, passed } of results) console.log(`${passed ? "PASS" : "FAIL"}  ${name}`);
  const failed = results.filter((r) => !r.passed).length;
  console.log(failed ? `\n${failed} of ${results.length} failed.` : `\nAll ${results.length} passed.`);
  process.exit(failed ? 1 : 0);
}
