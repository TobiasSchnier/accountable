// PreToolUse hook: blocks the coding agent from editing any file named .env, where the local keys live.
// File tools are checked by path. A shell command is blocked if it names a .env file at all, since a command
// can write a file in too many ways to tell a read from a write.
import { basename } from "node:path";
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8"));
const tool = input.tool_input ?? {};

const ENV_FILE = /(^|[\s"'`=:/<>|;&(])\.env(?=$|[\s"'`<>|;&)])/;

const filePath = tool.file_path ?? tool.notebook_path;
const blocked =
  (typeof filePath === "string" && basename(filePath) === ".env") ||
  (typeof tool.command === "string" && ENV_FILE.test(tool.command));

if (blocked) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          ".env holds the local keys and only the user edits it. Leave it alone and tell the user what to change there.",
      },
    }),
  );
}
