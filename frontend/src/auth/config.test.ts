import { afterEach } from "vitest";
import { readConfig } from "./config";

afterEach(() => {
  document.getElementById("accountable-config")?.remove();
});

function addConfig(text: string) {
  const script = document.createElement("script");
  script.type = "application/json";
  script.id = "accountable-config";
  script.textContent = text;
  document.head.append(script);
}

test("without the config in the page, as under Vite, there is none, so the stand-in is used", () => {
  expect(readConfig()).toBeNull();
});

test("it reads the Supabase address and publishable key the backend put in the page", () => {
  addConfig('{"supabaseUrl":"https://project.supabase.example","supabasePublishableKey":"sb_publishable_x"}');
  expect(readConfig()).toEqual({
    supabaseUrl: "https://project.supabase.example",
    supabasePublishableKey: "sb_publishable_x",
  });
});

test.each(["not json", '{"supabaseUrl":"https://x.example"}', "{}"])("a broken config counts as none: %s", (text) => {
  addConfig(text);
  expect(readConfig()).toBeNull();
});
