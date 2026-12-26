## 修复后，原来的测试还能过吗？

> 用 AskSlice 复查这次修复。只允许改购物车代码。看看有没有改到其他文件，再用原来的测试检查修复前后。

- **改动范围**　对比提供的两份文本，列出允许范围之外的改动和变更过的测试文件。
- **原测试复跑**　将原测试分别用于新旧代码。测试变动时，再把新测试放回旧代码上检查。报告列出从失败变成通过的断言、消失或改名的用例和跳过的检查。
- **使用条件**　文件比较可在本地 MCP 中使用。复跑需要单独允许本地脚本执行可信的小型 Node.js 项目，临时目录没有安全隔离能力。报告仅覆盖所选内容。[示例与安全说明](https://github.com/xl374/askslice/blob/v0.4.0/docs/REPLAY.md)

## 改主意了，下一位 AI 也跟得上

你先说“首页写上版本号”，后来改成“首页不要版本号”。现在，两条互相矛盾的要求不会再同时影响验收。明确替换后，旧要求和变更原因仍能查到。

- **改要求**　只替换或取消你点名的那一条，其他任务继续保留。同一路径的文件保护沿用原来的基线。
- **暂停和续做**　留下上次做到哪里、下一步要干什么。跟踪的文件变了，就先提醒复查。
- **纠错提醒**　同一份记录里，如果又处理到以前报告失败的文件，助手能看到相应提醒。
- **精简交接**　生成一条能发给另一个 AI 的短消息，优先显示 5 项待办，并标明其余数量。

试试 **“用 AskSlice 续做自检”**。它只用虚构数据，演示改要求、暂停和换助手。需要自动复查时，请保留完整记录和当前文件。插件不会在后台保存对话。

| 使用入口 | 下载附件 |
| --- | --- |
| 豆包「工作」等支持上传技能的客户端 | [AskSlice-Skill.zip](https://github.com/xl374/askslice/releases/download/v0.4.0/AskSlice-Skill.zip) |
| 编程助手、本地 MCP | [AskSlice.zip](https://github.com/xl374/askslice/releases/download/v0.4.0/AskSlice.zip) |

本地 MCP 请使用 `server.cjs`。技能脚本需要 Node.js 20+。v0.4.0 可以读取 v0.3.0 的验收记录。使用变更或暂停功能后，完整记录需要新版打开。旧版仍可接收短消息。新版尚未在豆包账号中实测。

## Did the original tests pass?

Compare selected text against allowed paths using local MCP. An opt-in local script replays trusted Node.js tests on both snapshots, flags missing or skipped cases and reports assertions that failed before and passed afterward. Changed tests always need review. Temporary copies provide no sandbox. [Examples and limitations](https://github.com/xl374/askslice/blob/v0.4.0/docs/REPLAY.md)

## Change the plan without losing your place

Replace or cancel a requirement, keep the decision history and save one next step. AskSlice flags changes to watched text and brings up previous failures tied to the same files. A compact handoff lists up to five open items and counts the rest.

Ask **“Run the AskSlice continuity self-check”** or run `node scripts/resume-demo.cjs` from the coding package. Keep the full private record for automatic rechecks. No background storage or cross-account sync.

Use the skill ZIP with a Node.js 20+ skill host or the full ZIP with local MCP via `server.cjs`. Classic MCP and HTTP retain their previous tool set. v0.3.0 records load directly. Edited or paused records need v0.4.0 or later. Earlier clients can read the short note. A live Doubao Work test is still pending.

[安装 / Install](https://github.com/xl374/askslice/blob/v0.4.0/docs/INSTALL.md) · [示例 / Examples](https://github.com/xl374/askslice/blob/v0.4.0/docs/AUDIT.md)
