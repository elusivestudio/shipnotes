import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_STORE_LIMIT,
  SUPPORTED_LANGUAGES,
  generateReleaseNotes,
} from "./release-notes.js";

const HELP = `Usage:
  shipnotes [options]

Input (choose one):
  --repo <path>        Git repository (defaults to current directory)
  --range <revision>   Git revision range, for example v1.2.0..HEAD
  --input <text>       Pasted commit subjects, separated by newlines
  --input-file <path>  Read pasted commit subjects from a file
                       With no input option, commit subjects are read from stdin

Output:
  --languages <list>   Comma-separated language codes (default: en)
  --format <format>    markdown or json (default: markdown)
  --store-limit <n>    App Store character limit (default: 4000)
  -o, --output <path>  Write output to a file instead of stdout
  --help               Show this help
  --version            Show version

Languages: ${Object.keys(SUPPORTED_LANGUAGES).join(", ")}`;

function optionValue(args, index, name) {
  if (index + 1 >= args.length || args[index + 1].startsWith("-")) {
    throw new Error(`${name} requires a value.`);
  }
  return args[index + 1];
}

export function parseArguments(args) {
  const options = {
    languages: ["en"],
    format: "markdown",
    storeLimit: DEFAULT_STORE_LIMIT,
  };

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    switch (argument) {
      case "--repo":
        options.repo = optionValue(args, index, argument);
        index += 1;
        break;
      case "--range":
        options.range = optionValue(args, index, argument);
        index += 1;
        break;
      case "--input":
        options.input = optionValue(args, index, argument);
        index += 1;
        break;
      case "--input-file":
        options.inputFile = optionValue(args, index, argument);
        index += 1;
        break;
      case "--languages":
        options.languages = optionValue(args, index, argument)
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean);
        index += 1;
        break;
      case "--format":
        options.format = optionValue(args, index, argument);
        index += 1;
        break;
      case "--store-limit": {
        const value = Number(optionValue(args, index, argument));
        if (!Number.isInteger(value) || value < 1) {
          throw new Error("--store-limit must be a positive integer.");
        }
        options.storeLimit = value;
        index += 1;
        break;
      }
      case "-o":
      case "--output":
        options.output = optionValue(args, index, argument);
        index += 1;
        break;
      case "--help":
      case "-h":
        options.help = true;
        break;
      case "--version":
        options.version = true;
        break;
      default:
        throw new Error(`Unknown option: ${argument}`);
    }
  }

  if (!["json", "markdown"].includes(options.format)) {
    throw new Error('--format must be either "markdown" or "json".');
  }
  if (Number(options.input !== undefined) + Number(options.inputFile !== undefined) > 1) {
    throw new Error("Choose only one of --input or --input-file.");
  }
  if (!options.languages.length) throw new Error("--languages cannot be empty.");

  return options;
}

function gitLog(repo, range) {
  const args = ["-C", resolve(repo), "log", "--no-merges", "--format=%s%x00", ...(range ? [range] : [])];
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).replaceAll(
      "\u0000",
      "\n",
    );
  } catch (error) {
    const details = error.stderr?.toString().trim();
    throw new Error(details ? `Could not read Git history: ${details}` : "Could not read Git history.");
  }
}

async function readStdin() {
  if (process.stdin.isTTY) return "";
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("utf8");
}

export function formatMarkdown(results) {
  return Object.values(results)
    .map(
      (result) =>
        `## ${result.name}\n\n### Release notes\n\n${result.releaseNotes}\n\n### App Store “What's New”\n\n${result.whatsNew}`,
    )
    .join("\n\n---\n\n");
}

export async function main(args = process.argv.slice(2)) {
  const options = parseArguments(args);
  if (options.help) {
    process.stdout.write(`${HELP}\n`);
    return;
  }
  if (options.version) {
    const packagePath = fileURLToPath(new URL("../package.json", import.meta.url));
    process.stdout.write(`${JSON.parse(readFileSync(packagePath, "utf8")).version}\n`);
    return;
  }

  let input = options.input;
  if (options.inputFile) input = readFileSync(resolve(options.inputFile), "utf8");
  if (input === undefined && !options.repo && !options.range) input = await readStdin();
  if (input === undefined && (options.repo || options.range)) {
    input = gitLog(options.repo ?? process.cwd(), options.range);
  }

  if (!input?.trim()) {
    throw new Error("Provide commits with --input, --input-file, --repo/--range, or stdin.");
  }

  const results = generateReleaseNotes(input, options);
  const rendered =
    options.format === "json" ? `${JSON.stringify(results, null, 2)}\n` : `${formatMarkdown(results)}\n`;

  if (options.output) {
    const { writeFileSync } = await import("node:fs");
    writeFileSync(resolve(options.output), rendered);
  } else {
    process.stdout.write(rendered);
  }
}
