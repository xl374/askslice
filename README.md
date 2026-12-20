# AskSlice

**Switch AI assistants with your latest instructions, progress and next step in one message.** · [中文介绍和使用方法](README.zh-CN.md)

**[Download the Agent Skill](https://github.com/xl374/askslice/releases/latest/download/AskSlice-Skill.zip)** · **[Download the coding plugin](https://github.com/xl374/askslice/releases/latest/download/AskSlice.zip)**

> Useful? Star this repo ⭐ — a star tells me people are still using it, so I keep maintaining it.

**[Try it in a chat](#i-just-want-to-continue-my-chat-with-another-ai).** You corrected a résumé draft. You helped with a redesign but never led it. The handoff keeps that correction for the next assistant.

![Handoff note example](docs/images/handoff-note.png)

A previous assistant reported three passing tests. When you supply the current files and `lib/cart.ts` has changed, AskSlice flags that report as `stale` so you know to rerun the tests.

![Stale check warning](docs/images/stale-check.png)

## Why not just use the AI's own memory

Memory stays with one account. Switch vendor, or open a new window, and it knows nothing about the work before. Memory also records what was said, not whether the files changed since: yesterday's passing tests still read as passing after someone edits the code.

A handoff note is plain text you hold. Give it to any assistant, delete any line, keep it in a file.

If your current assistant already remembers the project, you do not need this. It is for people juggling several assistants who retype the same instructions each time.

## I use Doubao Work or another skill host

If your client offers skill uploads, import [AskSlice-Skill.zip](https://github.com/xl374/askslice/releases/latest/download/AskSlice-Skill.zip) directly. After the client finishes its security review, enable `askslice`, select it in a task and say **“Run the AskSlice self-check.”**

The skill can prepare a handoff from visible text. File comparisons require tool access or permission to run the bundled scripts. The self-check uses synthetic data and should say when it could not run. [Import steps, verification limits and troubleshooting](docs/INSTALL.md#doubao-work)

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

Run `node scripts/demo.cjs` to try the workflow locally. The plugin returns copies. Your AI host controls writes, tests and attachments. Keep the original files. Local tools make no outbound calls, but the AI host sees what you share. A remote connector also receives the inputs you send it.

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
