## 豆包「工作」和其他支持技能导入的助手

这次更新把 AskSlice 现有的技能单独打包。**根据你看到的入口，选一个附件即可。**

| 你的使用方式 | 下载 |
| --- | --- |
| 豆包「工作」或其他客户端中的「上传技能」 | [AskSlice-Skill.zip](https://github.com/xl374/askslice/releases/download/v0.2.1/AskSlice-Skill.zip) |
| Codex CLI、Claude Code、Gemini CLI、千问 Qwen Code 或本地 MCP | [AskSlice.zip](https://github.com/xl374/askslice/releases/download/v0.2.1/AskSlice.zip) |

技能包第一层只有一份 `SKILL.md`。在「上传技能」中原样选择 ZIP，等平台安全检测完成，启用并选中 `askslice`，发送 **用 AskSlice 自检**。GitHub 自动生成的 Source code 压缩包供开发使用。

自检用一份虚构的 `sample.txt` 检查文件变化。只加载技能说明时仍可整理文字接力。文件检测需要客户端提供工具或允许执行包内脚本。

已在本地验证解压后的技能包及全部 10 个工具。**2026-12-20 在豆包「工作」实测：上传技能、安全检测、启用与自检全部通过，sample.txt 的 A→B 变化被判为 stale，脚本运行器为 Node.js 22。** 不同账号或版本的入口可能不同。 如果仍无法使用，请在 [#1](https://github.com/xl374/askslice/issues/1) 补充卡住的步骤和脱敏报错。[查看安装与排错指南](https://github.com/xl374/askslice/blob/v0.2.1/docs/INSTALL.md#doubao-work)

## English

Choose **AskSlice-Skill.zip** for an Agent Skills importer or **AskSlice.zip** for coding clients and local MCP. Both use the same skill. Existing coding client installation commands are unchanged.

After importing and enabling the skill, ask **“Run the AskSlice self-check.”** It checks a synthetic file without reading your project. Text handoffs work from the instructions alone. File checks need available tools or permission to run the bundled scripts.

Local tests cover the extracted package and all ten tools. An end-to-end test in a signed-in Doubao Work session is still pending.
