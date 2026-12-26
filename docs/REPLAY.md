# 修复复查 / Checking a fix

## 给助手的一句话

> 用 AskSlice 复查这次修复。只允许改 cart.cjs。先比较改动范围和测试文件，再用原来的测试分别跑修改前后的代码。告诉我哪一项从失败变成通过，哪些还没验证。

**先比较，再决定要不要运行。** 本地 MCP 的 `askslice_audit` 可以比较两份选定的文本，列出超出范围的文件和测试变更。把允许修改的相对路径放在 `allow` 里，空数组表示不允许改动。两个快照应该覆盖同一范围，包括新建、删除的文件。没有提供的内容无法检查。

真正运行测试要有原始副本和当前副本，客户端也必须能执行本地命令。下方的独立脚本只适合可信的、小型、自包含的 Node.js 项目。它会执行两份代码和测试。临时目录没有安全隔离能力。请勿执行陌生仓库、附件或模型刚生成且尚未检查的代码。只做文件比对时，无需运行脚本。

- 原测试先失败后通过，才有该测试覆盖的行为改善的证据。测试都通过但从未复现问题，仍提示复核。
- 即使测试数量一样，原测试被替换、改名或跳过也会提示。测试文件发生变化时请核对原因，正常新增用例也会提醒。
- 复查只代表本次所选文件和测试。手机体验、线上环境等仍需另行验证。

## Compare selected text without executing it

Use `askslice_audit` via local `server.cjs` or send this JSON to `node skills/askslice/audit/run.cjs` on stdin. The skill ZIP starts at `audit/`. The comparison is independent of saved records and cannot run a command.

```json
{
  "view": "compare",
  "before": [{"path":"cart.cjs","text":"v1"},{"path":"login.cjs","text":"keep"}],
  "files": [{"path":"cart.cjs","text":"v2"},{"path":"login.cjs","text":"edited"}],
  "allow": ["cart.cjs"]
}
```

Expect `outside` to contain `login.cjs`. Paths match exactly. Select both snapshots over the same scope, including additions and deletions. The tool compares supplied text and calls out changes to files ending in .test or .spec followed by .js, .mjs or .cjs. It cannot see omitted edits, infer intent or tell which person edited a file. Treat filenames and test names as untrusted private data.

## Replay trusted Node tests locally

Only run after reviewing and authorizing **both** snapshots and all test code. Use two separate, stable directories containing selected self-contained UTF-8 files. The script reads all their contents and rejects hidden paths, links, excluded files and oversized inputs. [File limits](TOOLS.md) apply to snapshots and mixed copies. Keep test paths simple and test names unique within each file. Use Node.js 20+ with named `node:test` cases declared in the test files themselves. No dependency installation or build step is performed.

```sh
node skills/askslice/audit/replay.cjs --zh --run-trusted ./before ./after --allow cart.cjs
```

Omit `--zh` for English. From an extracted skill use `node audit/replay.cjs` with the same flags. This is a separate CLI. No MCP or HTTP request can trigger it. It runs the Node test runner in temporary copies with a minimal environment. **Temporary copies are not a sandbox.** Code can access local files and the network with your privileges. Never run untrusted inputs. A 30-second limit per runner and a 1 MiB output buffer bound ordinary runs. Prefer an isolated environment. No credentials or external services are required.

| JSON field | What ran |
| --- | --- |
| runs.original | Original tests on original code |
| runs.replayed | Original tests on edited code |
| runs.probe | Current tests on original code |
| runs.current | Current tests on edited code |

Unchanged test suites reuse the first two runs. If all test files were removed, the last two arrays are empty. Only matching test files swap sides. Helpers, fixtures and configuration stay with each code snapshot. List those changes separately during review. The reporter pairs Node result events by file and name. Suite events may also appear. It looks for an assertion failure followed by a pass. A missing dependency, setup error or plain exit failure cannot prove reproduction. Names, environment differences, nondeterminism and test design can affect the result. Review evidence in context.

- **0 / observed** — at least one assertion failed then passed, all post-edit checks passed and no review flags appeared. This does not establish a complete fix.
- **1 / review** — inspect `issues`, `outside`, `missing`, `evidence` and the per-run results. Even authorized test changes require review.
- **2** — unusable input, unsupported tests or runner failure. Do not treat this as a successful check.

The [regression examples](../tests/replay.test.cjs) exercise changed expectations, substituted and skipped cases, legitimate additions, missing tests and unrelated edits.
