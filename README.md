# shipnotes

A dependency-free CLI that turns Git commits or pasted commit subjects into
user-facing release notes and App Store **What's New** copy.

It ignores internal-only commits, removes conventional-commit prefixes and pull
request numbers, groups changes into new features, fixes, and improvements, and
keeps every What's New entry within the App Store's 4,000-character limit.

## Install

Requires Node.js 18 or newer.

```sh
npm install -g .
```

## Usage

Generate English notes from a local repository and a revision range:

```sh
shipnotes --repo ./my-app --range v1.3.0..HEAD
```

Generate several languages as JSON:

```sh
shipnotes --repo . --range v1.3.0..v1.4.0 \
  --languages en,es,fr --format json
```

Pasted commit subjects can come from standard input:

```sh
printf '%s\n' \
  'feat: dark mode' \
  'fix: crash when opening settings' \
  | shipnotes --languages en,de
```

You can also use `--input "feat: dark mode"` or `--input-file commits.txt`.
Run `shipnotes --help` for every option. The supported language codes are:

- `en` English
- `de` German
- `es` Spanish
- `fr` French
- `it` Italian
- `ja` Japanese
- `ko` Korean
- `pt` Portuguese
- `zh-Hans` Simplified Chinese

Use `--store-limit` to test a stricter store requirement and `--output` to save
the rendered Markdown or JSON to a file.

## Development

```sh
npm test
```
