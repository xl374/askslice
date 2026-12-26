# Changelog

All notable changes to AskSlice are documented here, following
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.4.0] - 2026-12-26

### Added

- Read-only comparison of two text snapshots against explicitly allowed paths through the audit tool.
- Opt-in local replay of trusted Node.js tests on original and edited code. Reports include assertion transitions, skipped or missing cases, changed test files and unexpected edits.
- Explicit replacement and cancellation with reasons and retained history. Current reviews evaluate only active requirements.
- A pause point with a suggested next step and reminders from past failures linked by file path.
- A read-only brief that can be pasted into another assistant, plus an offline continuity demo and standalone skill check.

### Changed

- Existing v0.3.0 audit records are accepted. Records with history or a bookmark use format 2. Earlier clients can still read short handoff notes.
- Re-adding protection for the same path retains the original baseline. An empty active review cannot pass strict mode.

## [0.3.0] - 2026-12-24

### Added

- Requirement-by-requirement acceptance reports in English and Chinese, with portable checklists, correction reminders and history for external reports.
- File comparisons, protected text baselines and watched paths for detecting outdated claims. External reports always remain unverified.
- A standalone audit runner, a strict local CI check, an audit demo and an independent skill self-check.

### Changed

- Local plugin manifests and the npm MCP command now use `server.cjs`, adding `askslice_audit`. The classic `mcp.cjs` and HTTP endpoints keep the ten original tools.

## [0.2.1] - 2026-12-20

### Added

- A single-skill ZIP for hosts with an Agent Skills upload option, including Doubao Work where available. It uses the same guide, license and tools as the coding plugin.
- An optional self-check using only a synthetic file, with an explicit outcome when tools are unavailable.
- Release tests for the standalone ZIP, its self-check and all ten tools, plus a check that the Git tag matches the package version.
- Verified in a signed-in Doubao Work session on 2026-12-20: upload, review, enablement and the scripted self-check all succeeded, reporting stale for the synthetic file.

### Fixed

- The install guide now distinguishes skill import, local MCP and chat-only use. It previously grouped Doubao Work with ordinary chat. See [issue #1](https://github.com/xl374/askslice/issues/1) for the pending host-specific report.

## [0.2.0] - 2026-12-19

### Added

- A handoff message in nine languages that carries the latest requirements, decisions, reported checks and next step into another chat.
- File comparisons that identify changed, added and missing files when resuming from a checkpoint.
- Ten tools for handoffs, code inspection, edit review, reversible copies and ZIP import and export, plus two MCP prompts.
- One installation folder for Codex, Claude Code, Gemini CLI and Qwen Code, with English and Chinese guides.

### Changed

- The release process now synchronizes versions from `package.json` and builds `AskSlice.zip` from tracked files for a version tag.

[0.4.0]: https://github.com/xl374/askslice/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/xl374/askslice/compare/v0.2.1...v0.3.0
[0.2.1]: https://github.com/xl374/askslice/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/xl374/askslice/releases/tag/v0.2.0
