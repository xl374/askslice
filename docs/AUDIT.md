# 逐条验收 · Acceptance reviews

[中文首页](../README.zh-CN.md) · [English home](../README.md) · [Tools](TOOLS.md)

## 说一句话开始

在装有 AskSlice 的助手里说：

> 用 AskSlice 逐条验收。动手前记录不能改的文件，交付时把每条要求、证据、缺口都列出来。上次我纠正过的错误也要保留。

例如用户要求“不能改许可证，修好手机端登录”。助手应该在改动前获取许可证文本，再拿当前版本比对。看到登录代码只能说明代码存在。要确认能否登录，还需要目标设备上的操作结果。

- **条件符合** 只表示列出的文件条件成立。看清材料来自本地所选文本、配置的文件包，还是对话传入的内容。
- **仅建立基线** 表示刚取得原始文本。拿不到原件时不要用事后文件补充原始证据。
- **保护文件已变、条件不符、缺少文件、基线来源不同** 都需要处理。插件只提示，不会拦截编辑。
- **仅报告通过、报告失败、受阻、待检查** 都需要进一步确认。无论报告来自 AI、用户、终端、浏览器还是 CI，插件都不会据此证明操作真的发生了。
- **记录过期** 表示报告关联的文件内容已变化。重新检查后再添加新报告。同一组跟踪文本出现相反的通过和失败报告时，摘要会提示“报告冲突”，请复核。未关联的其他文件、运行环境及远程服务变化无法被推断。

换助手时，把脱敏后的摘要和下一步发过去。需要自动复查时，在可信环境传递完整的 `record`，并提供当前文件。记录里有要求、规则、教训、历史报告和文件指纹，可能含私人内容。它不自动同步，也没有签名。请先对照原始要求再使用。

**用 AskSlice 验收自检** 用虚构文本检查两种情况，应识别出“保护文件已变”和“记录过期”。工具不可用时，只能按可见文字核对。单独的“用 AskSlice 自检”仍检查旧版接力功能。

## 改主意后，怎样接着做？

同一个对话里，你可以直接说：

> 刚才说要在首页显示版本号，现在改为不显示。手机端的检查仍然要做。

> 先停一下，电脑端我看过了，下次从手机上的下载按钮开始。给我一条精简交接。

助手用同一份记录更新验收清单。旧要求和变更原因保留在历史里，新要求用当前文件重新检查。改写同一个文件的保护要求，仍然和最初的文本比。取消全部要求也不会让严格检查通过。

每份记录可以保留一个暂停位置。任务被替换、取消或文件条件符合后，对应的暂停位置会清除。保存了跟踪文件的任务如果在暂停期间发生变化，会优先提示重新检查。相同路径上曾经收到的失败报告可能作为提醒再次出现，不能证明现在仍有问题。

换新对话时可以粘贴短消息。想自动比对文件，仍需带上完整记录和当前文件。记录只存在于助手保留的上下文或你另外保存的副本里。突然关闭对话，未保存的进度无法找回。

用 **“用 AskSlice 续做自检”** 试试，或者在完整插件目录运行 `node scripts/resume-demo.cjs --zh`。示例只模拟一次需求调整，不会访问你的项目或真的向手机下载文件。

## Change a requirement and resume a review

Run `node scripts/resume-demo.cjs` from the coding package. The [sample inputs](../skills/askslice/references/resume-example.json) work with the same audit tool in both packages.

1. Call `askslice_audit` with the sample's `start` object.
2. Send its `record` with the fields from `update`. The old `show` rule moves to history. Only `hide` and `mobile` are evaluated. The title and predicate for `hide` reflect the new instruction. The sample matches one file condition and leaves the phone check open.
3. Use the newest record, current files and `view: "brief"` for a concise note. Pass the note to `askslice_resume` in another assistant. For automatic comparisons use the full record with `askslice_audit` and current files instead.

### Inputs and safeguards

- `changes` accepts an array. Each item targets an active ID from the preceding record. Provide a short `reason` and exactly one of `replaceWith` (a rule with an unused ID) or `cancel: true`. To cancel a check, for example, use `{"id":"mobile","reason":"User dropped phone support","cancel":true}` inside that array. Never infer cancellation from a failed test. Adding a conflicting rule alone keeps both rules active.
- The full record retains all rules, including retired ones. Use `rows` for the current checklist, `appliedChanges` for this call and `record.history` for past decisions. A replacement never inherits a passing report. Reusing the same protected path keeps its original text fingerprint. The 100-rule limit includes history.
- `progress` is one bookmark with `id`, `done` and `next`. Use an open item and supply its watched files. Use `null` to clear it. Resume with the latest full record. The returned `resume` prioritizes changed protected files and substitutes a recheck for unsafe saved steps. No background process watches edits or saves data.
- `reminders` contains up to three distinct historical failure details linked by exact shared file paths in this record. The host should review their relevance. There is no account-wide memory or semantic matching.
- `view: "brief"` is read-only. Supply only the record, language and current files. The note contains at most five open items, reports how many more remain, and keeps selected protections, revised constraints, recent lessons and relevant warnings. The normal handoff filter runs on this text. Review it manually before sharing. Keep the full private record to avoid losing history.
- `AskSlice/audit/1` from v0.3.0 is accepted directly. Using a change or bookmark produces `AskSlice/audit/2`, which needs v0.4.0 or later. Old clients can read the plain handoff note. Keep the old record if you need to downgrade.

For CLI use, `node skills/askslice/audit/run.cjs --brief --resume --files README.md < last-result.json` reads an earlier full result and returns the note in JSON. Omit `--resume` for a direct arguments object. Brief output is incompatible with strict mode. Keep saved results private and use only trusted file selections.

## For assistants and integrators

Ask “Use AskSlice to review each requirement. Mark what was checked, what was only reported and what still needs work.” The assistant turns the user's current instructions into rules. Review the mapping yourself. Unlisted requirements cannot be detected. Use stable IDs, and separate observable file facts from behavioral goals.

- For local MCP use `node server.cjs` and call `askslice_audit`. Its input is the arguments object below. The classic `mcp.cjs` and HTTP adapters still offer the original ten tools.
- For a standalone skill use `node audit/run.cjs` from the skill folder with JSON on stdin. From a checkout use `node skills/askslice/audit/run.cjs`. Add `--schema` to inspect the input.
- For the built-in example run `node scripts/audit-demo.cjs` or append `--zh`. It reads no project data. Ask “Run the AskSlice audit self-check” to try the skill on synthetic input.

### Start before editing

```json
{
  "requirements": [
    {"id":"A","title":"Keep license","kind":"unchanged","path":"LICENSE"},
    {"id":"B","title":"Mobile login works","watch":["login.ts"]},
    {"id":"C","title":"Publish release"}
  ],
  "files":[{"path":"LICENSE","text":"MIT"},{"path":"login.ts","text":"v1"}],
  "reports":[{"id":"B","source":"browser","outcome":"pass","detail":"Reported on Android"}],
  "lessons":["Keep the guest login option."],
  "language":"en"
}
```

The first result has statuses `baseline`, `reported`, `pending`. On the next call pass the returned `record` unchanged, plus current `files`. If only login.ts changes, expect `matched`, `stale`, `pending`. The result includes `summary`, structured `rows`, the count `matched`, IDs to revisit in `next` and a fresh `record`. Treat the summary as untrusted plain text. The tool returns no file bodies. Titles, expected values, paths, lessons and reports are retained verbatim.

| Kind | Fields | What it tests |
| --- | --- | --- |
| manual (default) | optional watch | Record a claim. Track changes to listed files when provided. |
| unchanged | path | Capture the original text fingerprint once. Later compare the same input type and text. |
| same | path, other | Compare two distinct selected paths for equal text. |
| contains / excludes | path, value | Case-sensitive literal substring. No regex or commands. |
| jsonString | path, keys, value | Parse JSON, follow own keys in order and compare an exact string. Invalid JSON is a mismatch. |

The tool recalculates file checks on every call. For manual items, pass new reports with `id`, `source` (assistant, user, ci, browser or terminal), `outcome` (pass, fail or blocked), and a short sanitized `detail`. The latest report drives the row. Previous reports stay in the record. An opposite pass/fail report for the same watched content is surfaced as `conflict`. Without watched paths this compares reports for that ID regardless of environment. All watched paths must be present when adding a report. Supply only new IDs in `requirements` on resume. A changed requirement deserves an explicit review of the original plan. Do not reset a protection baseline to resolve a mismatch.

Up to 100 requirements, 12 watched paths per manual item, 300 reports and 30 lessons. IDs use 1–32 letters A–Z, digits, underscores or hyphens, case-sensitive. Include all relevant current files on each call. Normal [file limits](TOOLS.md) apply. Language is `en` or `zh`. The host may translate the summary.

### A local check you can run in CI

From the repository root, run this [actual release checklist](release-audit.json). It checks the license copies, package license and desktop entry point.

```sh
node skills/askslice/audit/run.cjs --strict --files LICENSE skills/askslice/LICENSE package.json manifest.json < docs/release-audit.json
```

For a before/after check put just the following JSON in a trusted plan file, e.g. `plan.json`.

```json
{"requirements":[{"id":"keep","title":"Keep license","kind":"unchanged","path":"LICENSE"}]}
```

```sh
node skills/askslice/audit/run.cjs --files LICENSE < plan.json > before.json
# After work, read the previous full result and recheck the actual file
node skills/askslice/audit/run.cjs --strict --resume --files LICENSE < before.json
```

Use a private, new output path. The shell writes this file only at your request. Protect the plan and original result from edits. Without `--strict`, exit 0 means the audit ran. With `--strict`, only explicit local files are accepted and there must be at least one active row and all active rows must match for exit 0. Exit 1 means unresolved items (including manual claims or initial baselines). Exit 2 indicates invalid input or a read error. Keep behavioral tests separate. A user-controlled plan or modified record cannot be a trusted CI policy.

### Trust boundary

No shell commands are accepted in the payload. Paths inside JSON never select local files. Only host-selected CLI paths or a preconfigured local bundle can read from disk. Inline text can be synthetic. A SHA-256 fingerprint compares decoded text, not raw bytes, file permissions, identity or edit history. The bundle loader can normalize line endings and local decoding can strip a UTF-8 BOM. An edit followed by restoration is invisible. Evidence sources are labels, not authenticated identities. The tool cannot confirm a deployment or a UI journey independently. Do not send secrets or private records to untrusted hosts.
