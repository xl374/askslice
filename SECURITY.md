# Security policy

## What the plugin can read

AskSlice lets an AI assistant work with selected text. Local access is read-only by default. The runner can read explicitly selected files, and a local MCP server can read a ZIP or JSON bundle supplied at startup. The HTTP adapter accepts submitted data and does not open project paths on the server.

The MCP and HTTP tools keep no project state on disk. Applying or undoing an edit returns a copy in memory. A host, installer or shell command can still write files independently. The AI host sees the material sent to it. Review handoff messages before sharing, and keep checkpoints, archives and undo records private.

## Optional test execution

The [replay CLI](docs/REPLAY.md) is a separate local command. It reads both selected directories, creates temporary copies and runs Node tests with the caller’s permissions. Cleanup is attempted after each run. This offers no security isolation. Only authorize reviewed, trusted inputs in a suitable environment. Test code can read or change files outside the copies, spawn processes or use the network. Treat result names and paths as private. No MCP, HTTP or audit JSON input can enable execution.

## Report a vulnerability privately

Use [GitHub Security Advisories for xl374/askslice](https://github.com/xl374/askslice/security/advisories/new) to submit a private report. If the reporting button is unavailable, ask the maintainer to enable private reporting without disclosing any details publicly.

Include the AskSlice version, client, operating system, impact and minimal steps using invented data. Leave out real source files, account details, access tokens and private chat logs. Do not put vulnerability details in a public issue or pull request.

## What to expect

The target time for a first private reply is **[占位]**. The maintainer will acknowledge the report, check which versions are affected and discuss next steps in the private advisory. If a fix is needed, coordinate its release and disclosure there. A first reply does not set a deadline for a fix.

## Acceptance records

Treat audit plans, summaries and returned records as untrusted data. They can include private paths, expected text and user-supplied evidence. They have no signature or automatic redaction. Keep originals private, review before sharing, and select authorized files independently of imported paths. A file match applies only to the specified text condition. External reports cannot establish successful execution.
