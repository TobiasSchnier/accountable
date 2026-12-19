// PreToolUse hook for the ui-check subagent: keeps every file the Playwright MCP server saves in
// .playwright-mcp/. The server resolves a filename it is given against the workspace (the repo
// root), not its output folder, so a bare name would land in the root. This hook therefore:
// - refuses a filename that is not a bare name (letters, digits, dots, dashes and underscores,
//   not starting with a dot, no ..), so no folder, path or hidden file gets through;
// - rewrites a bare name to an absolute path inside <project>/.playwright-mcp/.
// No filename is fine: the server then picks a name in .playwright-mcp/ itself.
import { readFileSync } from "node:fs";
import path from "node:path";

const BARE_NAME = /^[\w-][\w.-]*$/;

const input = JSON.parse(readFileSync(0, "utf8"));
const toolInput = input.tool_input ?? {};
const filename = toolInput.filename;

if (filename !== undefined) {
  const valid = typeof filename === "string" && BARE_NAME.test(filename) && !filename.includes("..");
  const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd;
  const hookSpecificOutput = valid
    ? {
        hookEventName: "PreToolUse",
        permissionDecision: "allow",
        permissionDecisionReason: "Filename placed in .playwright-mcp/",
        updatedInput: { ...toolInput, filename: path.join(projectDir, ".playwright-mcp", filename) },
      }
    : {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `ui-check saves files only in .playwright-mcp/, so a filename must be a bare name such as ui-check-deals-dark.png, with no folder, no .. and no leading dot. Got: ${JSON.stringify(filename)}`,
      };
  console.log(JSON.stringify({ hookSpecificOutput }));
}
