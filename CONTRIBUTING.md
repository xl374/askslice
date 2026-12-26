# Contributing to AskSlice

Start with a reproducible task. A useful handoff report shows your last instruction, what should have survived the transfer and what the next assistant missed. Use fictional data and remove sensitive content. For vulnerabilities, follow the [security policy](SECURITY.md).

## Local checks

Use Node.js 20+ from a Git checkout. There are no runtime npm packages.

```sh
npm run sync
npx --yes prettier@3 --check "**/*.json"
npm test
node scripts/demo.cjs
node scripts/audit-demo.cjs
node scripts/resume-demo.cjs
```

Change the version in `package.json` only. Sync updates the five manifests, the version in `skills/askslice/SKILL.md`, the root skill with rebased links and both tool schemas. Edit the guide in `skills/askslice/SKILL.md`. Keep `skills/askslice/LICENSE` identical to `LICENSE` so clients that install the skill alone also receive the MIT license.

Codex reads `.agents/plugins/marketplace.json` and Claude Code reads `.claude-plugin/marketplace.json`. Each client requires a different JSON format for the same `askslice-tools` marketplace. Renaming it would break `askslice@askslice-tools`.

Keep the English and Chinese guides in sync. Tests compare the first two `text` blocks in each README with the starter prompt and actual handoff output, in that order.

## README figures

Run `python3 scripts/audit_gif.py` with Node.js 20+, Python 3.11+, Pillow, Noto Sans CJK SC and DejaVu Sans / Sans Mono. On Debian the font packages are `fonts-noto-cjk` and `fonts-dejavu-core`. The script runs a small cart test suite in a temporary directory, calls the real audit runner and prints a transcript. It verifies the expected regression and repair before writing `docs/images/audit.gif` and `docs/images/audit-zh.gif`. The animation typesets these results. The demo runs tests separately from the read-only audit. The optional [local replay CLI](docs/REPLAY.md) has its own trusted fixtures in tests/replay.test.cjs. Check both languages and stage the GIFs together.

Run `python3 scripts/figures.py` with Node.js, Python 3, Pillow, Noto Sans CJK SC and DejaVu Sans Mono available locally. The script calls the bundled tools with example data and writes both PNGs to `docs/images/`. It is only needed when updating the figures. Check the results and stage both images with the script.

## Integration checks

The ten core tools live in `skills/askslice/scripts/`. The audit lives in `skills/askslice/audit/` and is shared by the standalone runner and `server.cjs`. Keep the [release checklist](docs/release-audit.json) aligned with the actual release files. Test both success and missing or stale input. Keep project data in memory, never run uploaded code and distinguish earlier reports from fresh tests.

Run the integration checks in an isolated Python 3.11+ environment.

```sh
python -m pip install mcp==1.29.0
python tests/mcp_client.py
```

The official MCP client checks stdio, Streamable HTTP and authenticated REST against a loopback server. No provider API key or model call is needed. To check portability, pass four extracted plugin directories to the Python program.

## Packaging and release

Stage new files and review `git ls-files` for private data. Packaging excludes `.git*` paths (including `.github/`), ZIP files, `release/` and `node_modules/`. Run these checks from a local Git checkout.

```sh
python3 scripts/package.py
python3 tests/skill_package.py
```

- `release/AskSlice.zip` contains the full coding plugin. Extract it in an empty directory, run the tests and demo, and check client discovery with `node setup.cjs --check`.
- `release/AskSlice-Skill.zip` contains the tracked contents of `skills/askslice/` at the ZIP root. It must have exactly one `SKILL.md`. The package test checks file identity, links and all ten runner tools outside the checkout. It also executes the self-check example from the guide. Keep the example synthetic.

Update [the changelog](CHANGELOG.md) and [the release notes](docs/RELEASE.md) before tagging. Commit the synchronized files and confirm CI passes. Push a tag matching `v` followed by the package version. The release workflow checks the version, tests the plugin and the independent skill archive, then publishes both assets with the release notes.

For a host-specific report, record whether the failure happened during upload, review, activation or execution. Verify changes in the reported host before claiming an end-to-end fix.
