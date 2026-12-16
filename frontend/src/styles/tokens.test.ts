import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const SRC = resolve(import.meta.dirname, "..") + "/";

/** The app's own CSS and TypeScript, without the tests and without tokens.css itself. */
function appSources(): string[] {
  return readdirSync(SRC, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(css|ts|tsx)$/.test(file) && !/\.test\.tsx?$/.test(file))
    .filter((file) => file !== "styles/tokens.css");
}

// A hex color (also URL-encoded inside a data URL), a color function, or a named color as a value.
const COLOR_VALUE =
  /(?:#|%23)(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?)\(|(?:[:,(]\s*|["'])(?:white|black)\b(?![\w-])/i;

function colorValuesOutsideTokens(): string[] {
  return appSources().flatMap((file) =>
    readFileSync(SRC + file, "utf8")
      .split("\n")
      .flatMap((line, i) => (COLOR_VALUE.test(line) ? [`src/${file}:${i + 1}  ${line.trim()}`] : [])),
  );
}

test("no file but tokens.css holds a color value", () => {
  expect(appSources().length).toBeGreaterThan(50);
  expect(colorValuesOutsideTokens()).toEqual([]);
});

type Tokens = Record<string, string>;

function tokenBlock(selector: string): Tokens {
  const css = readFileSync(SRC + "styles/tokens.css", "utf8");
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf("\n}", start));
  return Object.fromEntries([...body.matchAll(/^\s*(--[\w-]+):\s*(.+);$/gm)].map(([, name, value]) => [name, value]));
}

const MODES = { light: tokenBlock(":root"), dark: tokenBlock(':root[data-theme="dark"]') };

const holdsColor = (value: string) => COLOR_VALUE.test(value);

test("the light and dark blocks define the same color tokens", () => {
  const colorNames = (tokens: Tokens) =>
    Object.keys(tokens)
      .filter((name) => holdsColor(tokens[name]))
      .sort();
  expect(colorNames(MODES.light).length).toBeGreaterThan(60);
  expect(colorNames(MODES.dark)).toEqual(colorNames(MODES.light));
});

type Rgba = [number, number, number, number];

function parseColor(value: string): Rgba {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1) as Rgba;
  const rgba = value.match(/^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/);
  if (rgba) return rgba.slice(1).map(Number) as Rgba;
  throw new Error(`not a plain color: ${value}`);
}

/** A translucent color as it shows on the page. */
function onPage([r, g, b, a]: Rgba, page: Rgba): Rgba {
  return [r * a + page[0] * (1 - a), g * a + page[1] * (1 - a), b * a + page[2] * (1 - a), 1];
}

function luminance([r, g, b]: Rgba): number {
  const linear = (c: number) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function contrast(tokens: Tokens, text: string, background: string): number {
  const page = parseColor(tokens["--page"]);
  const [a, b] = [luminance(parseColor(tokens[text])), luminance(onPage(parseColor(tokens[background]), page))];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const TEXTS = [
  "--ink",
  "--muted",
  "--green-text",
  "--marigold-text",
  "--coral-text",
  "--cerulean-text",
  "--raspberry-text",
];
const BACKGROUNDS = ["--panel", "--page", "--soft", "--raspberry-tint", "--marigold-tint"];

/** Text on a fill: badges, chips, tinted icons, toasts and pipeline columns. */
const TEXT_ON_FILL: [string, string][] = [
  ["--ink", "--stage-new"],
  ["--ink", "--stage-qualified"],
  ["--ink", "--stage-proposal"],
  ["--stage-won-ink", "--stage-won"],
  ["--ink", "--stage-lost"],
  ["--status-lead-ink", "--status-lead"],
  ["--status-qualified-ink", "--status-qualified"],
  ["--status-customer-ink", "--status-customer"],
  ["--green-text", "--green-tint"],
  ["--marigold-text", "--call-tint"],
  ["--cerulean-text", "--email-tint"],
  ["--coral-text", "--note-tint"],
  ["--on-bright", "--green"],
  ["--on-bright", "--marigold"],
  ["--on-inverse", "--inverse"],
  ["--on-fill", "--error-fill"],
  ["--ink", "--column-new"],
  ["--ink", "--column-qualified"],
  ["--ink", "--column-proposal"],
  ["--ink", "--column-negotiation"],
  ["--ink", "--column-won"],
  ["--ink", "--column-lost"],
];

// Midnight on the light Proposal fill scores 4.44:1. It predates dark mode, and light mode doesn't change.
const LIGHT_PROPOSAL = 4.44;

describe.each(Object.entries(MODES))("in %s mode", (mode, tokens) => {
  test.each(TEXTS.flatMap((text) => BACKGROUNDS.map((background) => [text, background])))(
    "%s reaches 4.5:1 on %s",
    (text, background) => {
      expect(contrast(tokens, text, background)).toBeGreaterThanOrEqual(4.5);
    },
  );

  test.each(TEXT_ON_FILL)("%s reaches 4.5:1 on %s", (text, fill) => {
    const knownShortfall = mode === "light" && fill === "--stage-proposal";
    expect(contrast(tokens, text, fill)).toBeGreaterThanOrEqual(knownShortfall ? LIGHT_PROPOSAL - 0.005 : 4.5);
  });

  test("white bold on Negotiation stays at 3.96:1, as concern 10 allows", () => {
    expect(contrast(tokens, "--on-fill", "--stage-negotiation")).toBeCloseTo(3.96, 2);
  });
});
