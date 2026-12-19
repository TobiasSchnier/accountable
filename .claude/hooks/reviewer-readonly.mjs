// PreToolUse hook for the reviewer subagent: lets through only shell commands that read.
// It is an allowlist, so anything it doesn't know is blocked. Each part of a pipeline or a chain
// (|, &&, ||, ;) must start with an allowed command and avoid the options that write or run other
// programs. Output may go only to /dev/null, and command substitution, process substitution,
// here-documents and leading variable assignments are refused, since each can run or write anything.
import { readFileSync } from "node:fs";

const COMMANDS = new Set([
  "git",
  "grep",
  "rg",
  "ls",
  "cat",
  "head",
  "tail",
  "wc",
  "find",
  "sort",
  "cut",
  "nl",
  "diff",
  "pwd",
  "echo",
  "basename",
  "dirname",
  "realpath",
  "stat",
  "cd",
]);

const GIT_SUBCOMMANDS = new Set([
  "status",
  "diff",
  "log",
  "show",
  "merge-base",
  "rev-parse",
  "rev-list",
  "blame",
  "ls-files",
  "ls-tree",
  "cat-file",
  "shortlog",
  "grep",
  "describe",
  "diff-tree",
  "name-rev",
  "branch",
  "stash",
]);

// Options that make an otherwise read-only command write a file or run another program.
const BANNED_ARGS = {
  git: [/^--output(=|$)/, /^-O/, /^--open-files-in-pager/],
  find: [/^-(exec|execdir|ok|okdir|delete|fprint|fprint0|fprintf|fls)$/],
  sort: [/^-[a-zA-Z]*o/, /^--output/],
  rg: [/^--pre/],
};

const BRANCH_WRITES =
  /^(-[dDmMcCfu]|--delete|--move|--copy|--force|--set-upstream-to|--unset-upstream|--edit-description|--track|--no-track)/;
const BRANCH_LISTS = /^(-l|--list|-a|--all|-r|--remotes|--contains|--no-contains|--merged|--no-merged|--points-at)/;

// Splits a command into parts at unquoted |, &, ; and newlines, and each part into words.
// Returns a reason string instead when the command uses a construct this hook refuses.
function parse(command) {
  const s = { command, i: 0, word: null, parts: [[]] };
  for (; s.i < command.length; s.i++) {
    const reason = step(s);
    if (reason) return reason;
  }
  endWord(s);
  return s.parts.filter((p) => p.length > 0);
}

function append(s, text) {
  s.word = (s.word ?? "") + text;
}

function endWord(s) {
  if (s.word !== null) s.parts.at(-1).push(s.word);
  s.word = null;
}

function step(s) {
  const c = s.command[s.i];
  const next = s.command[s.i + 1];
  if (c === "`" || (c === "$" && next === "(")) return "command substitution";
  if (c === "'" || c === '"') return readQuoted(s, c);
  if (c === "\\") {
    append(s, next ?? "");
    s.i++;
  } else if (c === " " || c === "\t") {
    endWord(s);
  } else if (c === "&" && next === ">") {
    endWord(s);
    s.i++;
    return readRedirect(s);
  } else if ("|&;\n".includes(c)) {
    endWord(s);
    s.parts.push([]);
  } else if (c === ">" || c === "<") {
    return readRedirect(s);
  } else {
    append(s, c);
  }
  return null;
}

// Reads a quoted string starting at the opening quote, and leaves s.i on the closing one.
// Inside double quotes the shell still expands $( and backticks, so those are refused there too.
function readQuoted(s, quote) {
  append(s, "");
  for (s.i++; s.i < s.command.length; s.i++) {
    const c = s.command[s.i];
    if (c === quote) return null;
    if (quote === '"' && (c === "`" || (c === "$" && s.command[s.i + 1] === "("))) return "command substitution";
    if (quote === '"' && c === "\\") s.i++;
    append(s, s.command[s.i] ?? "");
  }
  return "an unclosed quote";
}

// Reads a redirect starting at its > or <, and leaves s.i on its last character.
// Output may go only to /dev/null or to another file descriptor, such as 2>&1.
function readRedirect(s) {
  const c = s.command[s.i];
  if (s.command[s.i + 1] === "(") return "process substitution";
  if (c === "<" && s.command[s.i + 1] === "<") return "a here-document";
  // A file-descriptor number right before the redirect belongs to it, not to the command.
  if (/^\d+$/.test(s.word ?? "")) s.word = null;
  endWord(s);
  s.i++;
  if (c === ">" && s.command[s.i] === ">") s.i++;
  if (c === ">" && s.command[s.i] === "&") {
    while (/\d/.test(s.command[s.i + 1] ?? "")) s.i++;
    return null;
  }
  const target = readTarget(s);
  return c === ">" && target !== "/dev/null" ? "output redirected to a file" : null;
}

// Reads the file a redirect points at, as written, and leaves s.i on its last character.
function readTarget(s) {
  while (s.command[s.i] === " ") s.i++;
  let target = "";
  while (s.i < s.command.length && !" \t|&;\n<>".includes(s.command[s.i])) target += s.command[s.i++];
  s.i--;
  return target;
}

function checkGit(args) {
  let i = 0;
  while (args[i] === "--no-pager" || args[i] === "-C") i += args[i] === "-C" ? 2 : 1;
  const sub = args[i];
  const rest = args.slice(i + 1);
  if (!GIT_SUBCOMMANDS.has(sub)) return `git ${sub ?? ""} is not a read-only git command`;
  if (sub === "stash" && !["list", "show"].includes(rest[0])) return "git stash may only list or show";
  if (sub === "branch") {
    if (rest.some((a) => BRANCH_WRITES.test(a))) return "that git branch option changes branches";
    if (rest.some((a) => !a.startsWith("-")) && !rest.some((a) => BRANCH_LISTS.test(a)))
      return "git branch with a name creates a branch";
  }
  return null;
}

function check(command) {
  const parts = parse(command);
  if (typeof parts === "string") return `the command uses ${parts}`;
  for (const [name, ...args] of parts) {
    if (/^\w+=/.test(name)) return "a variable assignment before a command can change what it runs";
    if (!COMMANDS.has(name)) return `${name} is not on the reviewer's list of read-only commands`;
    const banned = (BANNED_ARGS[name] ?? []).find((re) => args.some((a) => re.test(a)));
    if (banned) return `that ${name} option writes a file or runs another program`;
    if (name === "git") {
      const reason = checkGit(args);
      if (reason) return reason;
    }
  }
  return null;
}

const input = JSON.parse(readFileSync(0, "utf8"));
const command = input.tool_input?.command;
const reason = typeof command === "string" ? check(command) : null;

if (reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `The reviewer only reads, and ${reason}. Allowed: ${[...COMMANDS].join(", ")}, and git ${[...GIT_SUBCOMMANDS].join(", ")}, piped or chained, with output only to /dev/null. Use Read, Grep or Glob instead, or note in the report what you couldn't check.`,
      },
    }),
  );
}
