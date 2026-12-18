import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { parseArguments } from "../src/cli.js";

const cli = fileURLToPath(new URL("../bin/shipnotes.js", import.meta.url));

test("parses CLI input and output options", () => {
  assert.deepEqual(parseArguments(["--input", "feat: x", "--languages", "en,es", "--store-limit", "200"]), {
    languages: ["en", "es"],
    format: "markdown",
    storeLimit: 200,
    input: "feat: x",
  });
});

test("CLI accepts pasted commits through stdin", () => {
  const output = execFileSync(process.execPath, [cli, "--languages", "en,fr", "--format", "json"], {
    encoding: "utf8",
    input: "feat: quick search\nfix: crash on launch",
  });
  const result = JSON.parse(output);

  assert.match(result.en.releaseNotes, /Quick search/);
  assert.match(result.fr.whatsNew, /Ajouté/);
});

test("rejects invalid option combinations", () => {
  assert.throws(() => parseArguments(["--format", "html"]), /markdown.*json/);
  assert.throws(() => parseArguments(["--store-limit", "0"]), /positive integer/);
  assert.throws(() => parseArguments(["--input", "a", "--input-file", "b"]), /only one/);
});
