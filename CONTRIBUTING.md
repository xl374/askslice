# Contributing to AskSlice

Start with a reproducible task. A useful handoff report shows your last instruction, what should have survived the transfer and what the next assistant missed. Use fictional data and remove sensitive content. For vulnerabilities, follow the [security policy](SECURITY.md).

## Local checks

Use Node.js 20+ from a Git checkout. There are no runtime npm packages.

```sh
npm run sync
npx --yes prettier@3 --check "**/*.json"
npm test
node scripts/demo.cjs
```

Change the version in `package.json` only. Sync updates the five manifests, the version in `skills/askslice/SKILL.md`, the root skill with rebased links and both tool schemas. Edit the guide in `skills/askslice/SKILL.md`. Keep `skills/askslice/LICENSE` identical to `LICENSE` so clients that install the skill alone also receive the MIT license.

Codex reads `.agents/plugins/marketplace.json` and Claude Code reads `.claude-plugin/marketplace.json`. Each client requires a different JSON format for the same `askslice-tools` marketplace. Renaming it would break `askslice@askslice-tools`.

Keep the English and Chinese guides in sync. Tests compare the first two `text` blocks in each README with the starter prompt and actual handoff output, in that order.

## README figures

Run `python3 scripts/figures.py` with Node.js, Python 3, Pillow, Noto Sans CJK SC and DejaVu Sans Mono available locally. The script calls the bundled tools with example data and writes both PNGs to `docs/images/`. It is only needed when updating the figures. Check the results and stage both images with the script.

## Integration checks

Keep one implementation for all clients in `skills/askslice/scripts/`. Test both success and missing or stale input. Keep project data in memory, never run uploaded code and distinguish earlier reports from fresh tests.

Run the integration checks in an isolated Python 3.11+ environment.

```sh
python -m pip install mcp==1.29.0
python tests/mcp_client.py
```

The official MCP client checks stdio, Streamable HTTP and authenticated REST against a loopback server. No provider API key or model call is needed. To check portability, pass four extracted plugin directories to the Python program.

## Packaging and release

Stage new files before running `python3 scripts/package.py`. It builds `release/AskSlice.zip` from `git ls-files`, excluding `.git*` entries (including `.github/`), ZIP files, `release/` and `node_modules/`. Review tracked files for private data first. Extract the archive into an empty directory, run the tests and demo, and check client discovery with `node setup.cjs --check`.

Before tagging, fill in the release date in [CHANGELOG.md](CHANGELOG.md), commit the synchronized files and confirm CI passes. Pushing a matching `v*` tag triggers the release workflow, which attaches `AskSlice.zip` to the GitHub release.
