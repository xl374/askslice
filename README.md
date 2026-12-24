# AskSlice

**Check each requirement against selected files, flag stale claims and hand unfinished work to the next AI.** · [中文介绍和使用方法](README.zh-CN.md)

**[Download the Agent Skill](https://github.com/xl374/askslice/releases/latest/download/AskSlice-Skill.zip)** · **[Download the coding plugin](https://github.com/xl374/askslice/releases/latest/download/AskSlice.zip)**

> After installation, ask **“Use AskSlice to review each requirement and show what still needs checking.”**

An assistant says the cart tests passed and mobile checkout works. If the cart code changed after the report, AskSlice flags the tests for a rerun. If the only evidence for checkout is that assistant's message, the row stays “Reported pass only”. [See the audit workflow](docs/AUDIT.md)

**[Try it in a chat](#i-just-want-to-continue-my-chat-with-another-ai).** You corrected a résumé draft. You helped with a redesign but never led it. The handoff keeps that correction for the next assistant.

![Handoff note example](docs/images/handoff-note.png)

A previous assistant reported three passing tests. When you supply the current files and `lib/cart.ts` has changed, AskSlice flags that report as `stale` so you know to rerun the tests.

![Stale check warning](docs/images/stale-check.png)

## Review a task

1. Before editing, ask **“Use AskSlice to track my requirements. Keep LICENSE unchanged and preserve zero quantities.”** Capture the original selected text before work begins.
2. Ask **“Review each requirement and show evidence, missing inputs and follow-ups.”** File predicates can match. A browser or test result still needs independent confirmation.
3. Share a sanitized summary with the next assistant. For a recheck, bring the original review record and current files. Records stay with you and do not sync across accounts automatically.

File reviews require local MCP via `server.cjs` or a skill host with Node.js 20+. Instructions alone support a text review only.

## I use Doubao Work or another skill host

If your client offers skill uploads, import [AskSlice-Skill.zip](https://github.com/xl374/askslice/releases/latest/download/AskSlice-Skill.zip) directly. After the client finishes its security review, enable `askslice`, select it in a task and say **“Run the AskSlice self-check.”**

The skill can prepare a handoff from visible text. The v0.2.1 handoff check was verified in Doubao Work on 2026-12-20: the self-check uses a synthetic sample.txt and passes only when it reports stale. For v0.3.0, separately ask **“Run the AskSlice audit self-check.”** This new check still needs confirmation in Doubao Work. [Import steps, verification limits and troubleshooting](docs/INSTALL.md#doubao-work)

## I write code

**Install the plugin to check file changes, review edits or undo a fix.** Download [AskSlice.zip](https://github.com/xl374/askslice/releases/latest/download/AskSlice.zip) and extract it into its own folder, or use a Git checkout. Keep that folder in place. With Node.js 20 or later, run this inside it.

```sh
node setup.cjs
```

Choose your clients, confirm their prompts and start a fresh chat. The same package works with Codex CLI, Claude Code, Gemini CLI and Qwen Code. It needs no npm runtime packages or extra model key.

For a chat-only client, use the [copyable message below](#i-just-want-to-continue-my-chat-with-another-ai).

| Ask your assistant | What happens |
| --- | --- |
| “Hand off this fix.” | Save a note and a checkpoint for the selected files. |
| “Continue from this checkpoint.” | Compare the current files and flag changed, missing or added paths. |
| “Find the failing line.” | See code near a stack frame, a range of lines or a literal match. |
| “Preview this fix, then apply the first edit.” | Review the change and get an updated copy with undo information. |
| “Undo that edit.” | Restore the earlier copy if the file has not changed again. |
| “Export these files.” | Get a ZIP of the selected text files through a host that supports attachments. |

Run `node scripts/audit-demo.cjs` for a review or `node scripts/demo.cjs` to try the workflow locally. The plugin returns copies. Your AI host controls writes, tests and attachments. Keep the original files. Local tools make no outbound calls, but the AI host sees what you share. A remote connector also receives the inputs you send it.

[Install and check compatibility](docs/INSTALL.md) · [Tools](docs/TOOLS.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [Contribute](CONTRIBUTING.md) · [MIT license](LICENSE)

## I just want to continue my chat with another AI

On a phone or in a chat without plugin support, paste this into the conversation you want to leave.

```text
I’m switching AI assistants. Write one message I can paste into the next chat. Keep my goal, latest requirements, completed work, discarded ideas and anything unverified. Include only essential excerpts or file names. Remove private details. Start by asking the next assistant to do one concrete next step. End by asking it to update this note when I say “handoff”. Return only that message.
```

Review the reply, remove private details and paste it into the next chat. Bring any necessary attachments separately. For the résumé example above, the English handoff reads as follows.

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
