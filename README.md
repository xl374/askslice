# AskSlice

**Which tests need a rerun? What did your AI skip?** AskSlice is a plugin for AI coding assistants. It checks selected files against your requirements, flags outdated test reports and lists what the next assistant needs to finish.

[简体中文](README.zh-CN.md) · [Download the coding plugin](https://github.com/xl374/askslice/releases/latest/download/AskSlice.zip) · [Download the Agent Skill](https://github.com/xl374/askslice/releases/latest/download/AskSlice-Skill.zip) · [Setup guide](docs/INSTALL.md)

![Three cart tests pass. One edit makes the report stale. A rerun catches a bug that turns zero into one. Mobile checkout remains untested after the fix.](docs/images/audit.gif)

One edit changed a cart quantity of **0** to **1**. When we supplied the edited file, AskSlice flagged the previous result as stale. Rerunning the tests caught the bug. Even after the fix, **mobile checkout was still untested**.

<details>
<summary>Where the results come from</summary>

The [demo script](scripts/audit_gif.py) runs three Node.js tests on a temporary cart example, edits the code and passes the results to the local AskSlice runner. The animation shows the actual values and review statuses. AskSlice labels a passing result “Reported pass only” because the test runner supplied that result. AskSlice itself checks the selected text.

[How file checks and reports work](docs/AUDIT.md) · [Reproduce the animation](CONTRIBUTING.md#readme-figures)

</details>

## Did the fix pass the original tests?

Changing the expected quantity from zero to one can make a broken cart pass. Ask your assistant:

> Use AskSlice to check this fix. Only cart.cjs may change. Flag other edits and rerun the original tests before and after the fix.

Local MCP compares selected text without executing it. A separate opt-in runner can replay trusted, self-contained Node.js tests, report missing or skipped cases and identify assertions that failed before the edit and passed afterward. [Example and limits](docs/REPLAY.md)

## Try a review

With AskSlice enabled, send this before editing begins.

> Use AskSlice to track my requirements. Keep LICENSE unchanged, preserve a quantity of zero and test checkout on a phone. Record the original files before editing.

When the assistant says it’s done, follow up.

> Go through each requirement. Show what you checked, what changed since the last test and what still needs a person or a device.

You can also run a sample review from an extracted plugin or a checkout with Node.js 20+. It uses sample data and needs no AI account.

```sh
node scripts/audit-demo.cjs
```

## When the plan changes

> Leave the version off the homepage after all. Desktop is checked. Pause here and give me a short handoff for the mobile download check.

AskSlice keeps the decision in history and drops the old rule from the active review. The next assistant can pick up at the phone check. Bring the private record and current files for automatic comparisons. Records do not sync across accounts.

Try **“Run the AskSlice continuity self-check”** or `node scripts/resume-demo.cjs`. [See the change and resume example](docs/AUDIT.md)

## I write code

Download [AskSlice.zip](https://github.com/xl374/askslice/releases/latest/download/AskSlice.zip), extract it into its own folder and keep it there. With Node.js 20+ installed, run this inside the folder:

```sh
node setup.cjs
```

Choose **Codex CLI, Claude Code, Gemini CLI or Qwen Code**, confirm the client prompts and start a new chat. No extra model key or runtime npm packages are required.

For [manual local MCP setup](docs/INSTALL.md#standard-mcp-configuration), use `server.cjs` for all 11 tools, including `askslice_audit`. The older `mcp.cjs` entry and remote HTTP offer the original ten tools.

<details>
<summary>More things to ask while coding</summary>

| Ask your assistant | What you get |
| --- | --- |
| “Find the failing line.” | A small excerpt around a stack frame or literal match. |
| “Preview this fix, then apply the first edit.” | A revised copy and an undo record. |
| “Undo that edit.” | The previous copy if the file has not changed again. |
| “Export these files.” | A ZIP of selected text files if the client supports attachments. |
| “Hand off this fix.” | A short message for the next assistant and an optional file checkpoint. |

When resuming, provide the current files with the checkpoint. AskSlice flags changed files so the next assistant knows which results to recheck. This example shows the warning in Chinese.

![A previously reported test pass is stale after lib/cart.ts changes](docs/images/stale-check.png)

</details>

## I use Doubao Work or another skill host

If your client has an **Upload skill** option, upload [AskSlice-Skill.zip](https://github.com/xl374/askslice/releases/latest/download/AskSlice-Skill.zip) without unpacking it. After the security review, enable `askslice` and select it in a new task.

Ask **“Run the AskSlice audit self-check.”** On synthetic data, expect a changed protected file and a stale report. The earlier handoff check passed in Doubao Work with v0.2.1. The v0.4.0 audit and continuity checks still need confirmation there. [Import and troubleshooting](docs/INSTALL.md#doubao-work)

File checks require a host that can run the Node.js 20+ scripts or connect to the local MCP server. A host that only reads skill instructions can review visible text.

## What stays private?

MCP tools make no outbound requests and return copies. Your assistant sees the inputs you share. The optional local replay script executes project code in temporary copies with your permissions. Run trusted code only. Remote connectors receive submitted data. Keep original files and review records private. To resume a review elsewhere, bring the record and current files yourself.

## I just want to continue my chat with another AI

On a phone or in a chat without plugin support, paste this into the conversation you want to leave.

```text
I’m switching AI assistants. Write one message I can paste into the next chat. Keep my goal, latest requirements, completed work, discarded ideas and anything unverified. Include only essential excerpts or file names. Remove private details. Start by asking the next assistant to do one concrete next step. End by asking it to update this note when I say “handoff”. Return only that message.
```

Remove private details from the reply, then paste it into the next chat. Bring any necessary attachments separately. For example, you helped with a redesign and want your résumé to reflect your actual role.

```text
Continue with the next step below. Follow my latest instructions. If blocked, ask for just the one thing you need most.
Goal: Write one résumé bullet for a product internship.
Keep: Under 25 words. Do not invent numbers.
Done: Confirmed I interviewed students, organized feedback and followed up on a redesign.
Avoid: Do not imply that I led the project.
Reported checks: Unverified
Next: Give me one sentence I can paste into my résumé.
When I say “handoff”, update this note for the next AI and leave out private details.
```

The next assistant can go straight to a sentence like this.

> Interviewed students, organized feedback and tracked progress on a product redesign.

<details>
<summary>See the same handoff in Chinese</summary>

![Handoff note example](docs/images/handoff-note.png)

</details>

---

[Audit guide](docs/AUDIT.md) · [Tools](docs/TOOLS.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [Contribute](CONTRIBUTING.md) · [MIT license](LICENSE)
