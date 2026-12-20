# Changelog

All notable changes to AskSlice are documented here, following
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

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

[0.2.1]: https://github.com/xl374/askslice/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/xl374/askslice/releases/tag/v0.2.0
