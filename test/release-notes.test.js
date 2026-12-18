import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_STORE_LIMIT,
  generateReleaseNotes,
  parseCommits,
  truncate,
} from "../src/release-notes.js";

test("parses, categorizes, cleans, and deduplicates commit subjects", () => {
  assert.deepEqual(
    parseCommits(`feat: dark mode (#42)
fix(auth): handle expired sessions
perf: load projects faster
chore: update dependencies
feat: dark mode (#42)`),
    [
      { category: "features", subject: "Dark mode" },
      { category: "fixes", subject: "Handle expired sessions" },
      { category: "improvements", subject: "Load projects faster" },
    ],
  );
});

test("generates localized grouped release notes and What's New text", () => {
  const result = generateReleaseNotes("feat: sharing\nfix: export crash", {
    languages: ["en", "es"],
  });

  assert.match(result.en.releaseNotes, /### New\n- Sharing/);
  assert.match(result.en.whatsNew, /• Added sharing/);
  assert.match(result.es.releaseNotes, /### Novedades/);
  assert.match(result.es.whatsNew, /• Añadido sharing/);
});

test("What's New text never exceeds the store character limit", () => {
  const commit = `feat: ${"a".repeat(5000)}`;
  const result = generateReleaseNotes(commit, { storeLimit: 80 });

  assert.ok(Array.from(result.en.whatsNew).length <= 80);
  assert.equal(result.en.characterCount, Array.from(result.en.whatsNew).length);
  assert.match(result.en.whatsNew, /…$/);
});

test("rejects unsupported language and empty useful history", () => {
  assert.throws(() => generateReleaseNotes("chore: deps", { languages: ["en"] }), /No user-facing/);
  assert.throws(() => generateReleaseNotes("feat: x", { languages: ["xx"] }), /Unsupported language/);
});

test("truncate accounts for Unicode characters and validates limits", () => {
  assert.equal(Array.from(truncate("😀😀😀", 2)).length, 2);
  assert.equal(truncate("short", DEFAULT_STORE_LIMIT), "short");
  assert.throws(() => truncate("text", 0), /positive integer/);
});
