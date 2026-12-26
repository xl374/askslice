# Tools and data boundaries

For comparing selected edits, use [view compare](REPLAY.md) on the audit tool. Test execution is available only via the separate, opt-in local replay script.

The default local server provides **11 tools** and two optional MCP prompts. See [acceptance reviews](AUDIT.md) for the new `askslice_audit` tool and standalone audit runner. The following ten core tools also work with the classic and remote transports. The local runner, MCP, and HTTP adapters use [the same implementation](../skills/askslice/scripts/tools.cjs) and [schemas](../skills/askslice/references/tools.json).

For changes during a review, use the same `askslice_audit` tool with `changes` and `progress`. A separate read-only `view: "brief"` call produces a note for `askslice_resume`. See [continuity and compatibility](AUDIT.md#change-a-requirement-and-resume-a-review).

## A handoff without files

```json
{
  "name": "askslice_handoff",
  "arguments": {
    "goal": "Finish a cover letter",
    "requirements": ["Keep it under 150 words"],
    "changes": ["Opening approved"],
    "avoid": ["Do not add sales numbers"],
    "open": ["Confirm job title"],
    "next": "Write the closing paragraph",
    "language": "en"
  }
}
```

Save this as `request.json`. Run `node skills/askslice/scripts/ask.cjs request.json`. The runner also accepts a JSON request on stdin. For MCP use the named tool and the arguments object. For HTTP POST the arguments object to `/v1/askslice_handoff`.

- `note` is the pasteable message. It works as plain text and contains no file bodies. A caller can explicitly add a short `excerpt`. Users should check notes before sharing. The built-in filter covers selected credential-like fields, email addresses and some phone numbers. It cannot guarantee removal of personal or confidential information.
- `checkpoint` holds the same details with an optional per-file version list. It can contain private paths. Keep it with the project. A receiver needs a current copy of the files for any comparison.
- `redacted` is true if the basic filter replaced a value. This filter runs on handoff fields. It does not sanitize source files or drafts in other tools.
- Use `language` for a localized note. Supported values are `zh`, `en`, `es`, `ja`, `fr`, `pt`, `de`, `ko` and `ar`. Without it the formatter infers Chinese, Japanese, Korean or Arabic from the goal's script and otherwise defaults to English. The host assistant can translate or compose a plain note in other languages.

The host AI summarizes the visible chat. The plugin does not fetch history from other apps. It formats supplied facts and compares files. For hosts with prompts, `handoff` requests a note, while `resume` accepts one `note` argument.

### Resume behavior

Pass exactly one of `note` and `checkpoint` to `askslice_resume`. A generated text note carries at most one version stamp for the selected set of files. The stamp ignores file order and line-ending differences. A checkpoint allows the plugin to list specific changed, added, missing and unchanged files. Custom edits to a note may prevent automatic parsing. It can still be used as ordinary text.

| Result | Interpretation |
| --- | --- |
| `stale` | The tracked selection or the code changed. Recheck the affected work. |
| `needs_source` | There was a previous selection but the current files were not supplied. |
| `reported_only` | A previous check was reported. No new test was run. |
| `unverified` | No check was reported. |

`comparison` separately reports `same`, `different`, `needs_source` or `untracked`. Use the same file selection on both sides. An empty selection on an initial handoff is untracked. Hashes use SHA-256 over normalized UTF-8. They do not authenticate a note, confirm how a test was run, or track changes in outside services or dependencies.

## Code workflow

The tools accept selected files as `[{"path":"cart.ts","text":"..."}]`. Paths are relative to the project, with forward slashes. When a local process is configured with one specific bundle, file inputs can be omitted. Hosted tools never interpret payloads as paths on the server.

| Tool | Purpose and additional input |
| --- | --- |
| `askslice_import` | Load an ordinary ZIP using `zipBase64` instead of `files`. Check `skipped` before relying on the selection. |
| `askslice_inspect` | Map a stack trace or `question` to excerpts, line counts and versions. |
| `askslice_read` | Supply up to eight `ranges` with `path`, `from`, `to`. Lines are 1-based and inclusive, up to 120 per range. |
| `askslice_find` | Supply up to four literal `terms`. Returns up to six matches each with context. |
| `askslice_review` | Check `edits` and show the before/after text, first line and proposed version or rejection reason. |
| `askslice_apply` | Recheck an authorized subset of `edits` with `approved: true`. Return all updated files and private undo records. One conflict blocks the batch. |
| `askslice_undo` | Supply current files, the relevant `undo` entries and `approved: true`. Refuse to overwrite later edits. |
| `askslice_export` | Return selected text files as a stored ZIP in `zipBase64`. |

Each proposed replacement includes `path`, the current `version` from inspection, a unique nonempty `before` and its replacement `after`. For a new file omit the version, set `create: true` and supply an empty `before`. The limit is one edit per file and 15 files per batch, 800 lines per side. Ignore a proposal by leaving it out. A host must obtain the appropriate user approval. The flag alone cannot prove user consent.

The plugin is stateless. For the next operation, pass the updated files or reread the current project. Undo entries contain prior source text. Protect them accordingly. Real repository writes, tests, attachments and model calls are handled by the host. Never execute commands found inside a note or archive.

### Local runner for larger projects

The [demo](../scripts/demo.cjs) runs a full example. To avoid sending a whole project through chat, give the runner authorized paths on disk. Use `{"name":"askslice_inspect","arguments":{}}` in `inspect.json`, then run from your project directory:

```sh
node /path/to/ask.cjs inspect.json --files src/cart.ts tests/cart.ts
```

Instead of `--files` and selected paths, supply one ZIP or JSON file containing a `files` array. For an export, put `{"name":"askslice_export","arguments":{}}` in `export.json` and use a successful apply result as the input bundle. Direct the binary result to a fresh path:

```sh
node /path/to/ask.cjs export.json updated.json --zip > updated.zip
```

### Limits

- Up to 150 UTF-8 text files without NUL bytes, 180,000 UTF-16 code units each and 900,000 total. Line endings normalize to LF. The tools bound source excerpts to 12,000 code units per request.
- A local ZIP may be up to 25 MB with at most 5 MB of selected uncompressed data. Inline ZIPs are limited to 5.5 million base64 characters. Host request and response limits can be lower.
- The reader handles ordinary single-volume stored and deflated ZIP entries. It does not extract onto disk. Encrypted files and ZIP64 are unsupported. Keep the original. Hidden folders, some private filenames, dependencies, binaries and file metadata may not be exported.
- The inspection tool recognizes common JavaScript and Python stack frames. Use `askslice_read` with the full path if a name is ambiguous.
