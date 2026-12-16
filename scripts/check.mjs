// npm run check: formatting, lint, types, secrets, then every test suite.
// With --quick (npm run check:quick) it leaves out the end-to-end tests.
import { runSteps, TEST_STEPS } from "./run-steps.mjs";

const STATIC_STEPS = [
  ["Formatting (Prettier)", "prettier --check ."],
  ["Lint (ESLint)", "eslint ."],
  ["Formatting (ruff format)", "uv run ruff format --check"],
  ["Lint (ruff check)", "uv run ruff check"],
  ["Types (ty)", "uv run ty check"],
  ["Secrets in the files (gitleaks)", "gitleaks dir . --no-banner --redact"],
  ["Secrets in the history of every branch (gitleaks)", 'gitleaks git --log-opts="--all" --no-banner --redact'],
];

const quick = process.argv.includes("--quick");
const testSteps = quick ? TEST_STEPS.filter(([, command]) => command !== "npm run test:e2e") : TEST_STEPS;

runSteps([...STATIC_STEPS, ...testSteps]);
