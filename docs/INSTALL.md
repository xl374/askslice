# Install AskSlice · 安装 AskSlice

[中文首页](../README.zh-CN.md) · [English](../README.md) · [Releases](https://github.com/xl374/askslice/releases)

## Pick one download · 选一个下载

| 使用入口 / Where you work | 选择 / Download | 怎么用 / Next step |
| --- | --- | --- |
| 豆包「工作」的「上传技能」或其他 Agent Skills 导入入口 | [AskSlice-Skill.zip](https://github.com/xl374/askslice/releases/latest/download/AskSlice-Skill.zip) | 原样上传 ZIP / Import the ZIP directly |
| Codex CLI, Claude Code, Gemini CLI, Qwen Code | [AskSlice.zip](https://github.com/xl374/askslice/releases/latest/download/AskSlice.zip) | 解压后运行安装命令 / Extract and run setup |
| Other local MCP hosts | [AskSlice.zip](https://github.com/xl374/askslice/releases/latest/download/AskSlice.zip) | [配置 MCP / Configure MCP](#standard-mcp-configuration) |
| 普通聊天 / Chat only | 无需下载 / No download | [中文提示词](../README.zh-CN.md#我只是想换个-ai-接着聊) · [English prompt](../README.md#i-just-want-to-continue-my-chat-with-another-ai) |

两个下载来自同一份技能源码。选择适合当前客户端的一个即可。GitHub 自动生成的 **Source code** 用于开发，单技能导入请选择名称带 **Skill** 的附件。

Both archives contain the same skill. A skill importer needs the single root `SKILL.md` in `AskSlice-Skill.zip`. The full plugin and GitHub source archives also include installation files and a second copy of the guide.

## Doubao Work

### 豆包「工作」导入与自检

1. 在[豆包](https://www.doubao.com/)进入「工作」，在技能管理中查找「上传技能」。菜单位置和权限可能因客户端、版本或工作区而异。
2. 选择 [AskSlice-Skill.zip](https://github.com/xl374/askslice/releases/latest/download/AskSlice-Skill.zip)，保留原始 ZIP。无需在电脑上启动 MCP 服务，也无需在聊天框发送压缩包。
3. 等待平台安全检测完成，按平台提示启用 `askslice`。如果已有同名技能，先核对来源并备份自己的修改，再决定是否替换。
4. 新建工作任务，选中 `askslice`，发送 **用 AskSlice 自检**。自检只使用虚构的 `sample.txt`。它不会要求查看项目、上传真实文件或提供密钥。
5. v0.3.0 新增 **用 AskSlice 验收自检**。另发这句话，预期识别“保护文件已变”和“记录过期”。旧版自检通过不能证明新版验收成功。
6. v0.4.0 可以发送 **用 AskSlice 续做自检**。预期旧要求退出验收，新要求符合，手机检查仍保留，短消息能恢复下一步。
7. 试一次交接。发送 **用 AskSlice 接力。我要写一句实习经历，只参与了访谈，别写成项目负责人。下一步压缩到 30 字以内。** 接力条应保留角色限制和下一步。把它粘到新任务，检查助手是否按要求继续。

| 现象 | 如何判断和处理 |
| --- | --- |
| 看不到「上传技能」 | 确认当前是「工作」及账号是否开放该入口。只有普通聊天时可用[文字接力](../README.zh-CN.md#我只是想换个-ai-接着聊)。 |
| 提示找不到 `SKILL.md` 或名称、描述缺失 | 核对文件名为 `AskSlice-Skill.zip`。打开 ZIP 第一层就应看到一个大写的 `SKILL.md`。若客户端要求选择文件夹，解压后选直接包含它的目录。 |
| 上传成功但无法启用 | 查看安全检测和工作区策略。被明确拦截时保留提示，遵守平台限制。 |
| 客户端只允许单文件技能 | 在允许导入说明文件时可单独选择 `SKILL.md`。它能指导文字交接，单独上传不会带入脚本或自动注册工具。 |
| 已读取技能说明，文件检测未运行 | 能做文字接力。文件检测还需要可调用的 AskSlice 工具，或可运行包内脚本的 Node.js 20+ 环境。 |
| 自检报告 `stale` 和 `sample.txt` | 这表示示例的 A → B 变化被识别。实际项目的测试仍要单独执行。若需核实，可查看客户端提供的工具调用记录。 |
| 回答没有使用技能 | 确认技能已启用并在当前任务选中。请记录客户端版本、卡住的步骤、报错原文或脱敏截图。 |

**验证范围**　已核对豆包公开界面的技能上传提示，已在本地解压并运行技能包。v0.2.1 于 2026-12-20 在登录后的豆包「工作」中完成一次实测：上传 AskSlice-Skill.zip，安全检测通过，启用 askslice 后发送「用 AskSlice 自检」，技能用 Node.js 22 脚本运行器识别出 sample.txt 由 A 变为 B，判定 stale。不同账号或版本的入口可能不同。实际问题可在 [#1](https://github.com/xl374/askslice/issues/1) 补充。请删去密钥、私人对话、文件内容和账号信息。

### Instructions for other Agent Skills hosts

Where a client offers **Upload skill**, use the **AskSlice-Skill.zip** asset. If a folder is required, extract the ZIP and choose the directory that directly contains `SKILL.md`. Wait for the host's review, enable `askslice` and select it in a new task. Check before replacing a skill with the same name.

Ask **“Run the AskSlice self-check.”** The skill uses a synthetic file named `sample.txt`. A working file check reports `stale` after the text changes from A to B. The skill can still prepare a text handoff without script access. File checks need registered AskSlice tools or permission to run the included scripts with Node.js 20+. Uploading a skill does not grant local file access or register an MCP server.

The v0.2.1 Doubao Work handoff self-check was reported successful on 2026-12-20. The v0.4.0 audit and continuity features still need a signed-in host test. If a step fails, include the client, version, selected asset, failing step and sanitized error text in [the issue](https://github.com/xl374/askslice/issues/1).

## Install from the same folder

Extract `AskSlice.zip` into its own directory or use a clean checkout. Keep the directory in place. Some clients retain a link to it. To detect available developer clients without changing anything:

```sh
node setup.cjs --check
```

Run `node setup.cjs` to install. Use `node setup.cjs --zh` for Chinese prompts. The script looks for supported command-line clients on PATH, shows their executable paths, then waits for a choice. Enter a number, several comma-separated numbers, or `A`. Press Enter without typing to cancel. The installer calls the official commands, without editing your settings files directly or accepting the clients' trust prompts for you.

Make sure this is the directory you intended to trust. The clients can run plugin code. Use a clean checkout that contains no private project files.

## Verification

The client installation checks below cover the earlier plugin. For v0.4.0, test the audit separately with the [audit self-check](AUDIT.md).

| Client or protocol | What was checked in isolated Linux environments |
| --- | --- |
| Codex CLI 0.172.0-alpha.2 | Local marketplace installation, enabled plugin and bundled skill runner |
| Claude Code 2.1.353 | Native plugin manifest, marketplace installation and local MCP connection |
| Gemini CLI 0.74.1 | Local extension installation, skill discovery and local MCP connection |
| Qwen Code 0.30.6 | Extension installation, enabled skill and local MCP connection |
| MCP Python SDK 1.29.0 | Discovery, both prompts and all ten tools over stdio and loopback Streamable HTTP |
| MCPB and OpenAPI | Desktop manifest and bundle structure, OpenAPI 3.1 schema and authenticated local requests |

这些是编程客户端和接口的实测，未登录你的 AI 账号，也未测试手机 App 内直接安装或线上模型回答质量。ChatGPT 的自定义 MCP 连接入口受账号和工作区设置限制。[OpenAI 的说明](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt-beta)将连接操作列为网页端功能。

These checks cover client integration. We did not evaluate live model replies, mobile apps or individual subscriptions. Tool access depends on the host.

**Windows and macOS.** The installer handles Windows paths and looks for both `.exe` and `.cmd` launchers. Neither Windows nor macOS has been verified on a physical machine. Windows users are welcome to [report installation results](https://github.com/xl374/askslice/issues) with the OS, Node.js and client versions.

安装器已处理 Windows 路径及 `.exe`、`.cmd` 启动方式。Windows 和 macOS 均未在真机上验证。欢迎 Windows 用户[反馈安装结果](https://github.com/xl374/askslice/issues)，请附上系统、Node.js 和客户端版本。

## Manual installation for maintainers

The setup command above handles client differences. If a policy or a client prompt blocks setup, the underlying commands are listed here for diagnosis. Use only the relevant row from the extracted directory.

| Client | Built-in commands |
| --- | --- |
| Codex | `codex plugin marketplace add .` then `codex plugin add askslice@askslice-tools` |
| Claude Code | `claude plugin install askslice --marketplace ./` |
| Gemini CLI | `gemini extensions install .` |
| Qwen Code | `qwen extensions install .` |

Codex reads `.agents/plugins/marketplace.json` and Claude Code reads `.claude-plugin/marketplace.json`. The two clients require different JSON formats for the same `askslice-tools` marketplace. Keep the name for `askslice@askslice-tools`.

On Qwen, choose the single `askslice` entry if asked. Check with `qwen mcp list` or `gemini mcp list`. Claude Code checks local servers in trusted working folders. Codex loads the bundled skill and Node runner. Start a fresh conversation after installation. Use the client's own manager to disable or uninstall a plugin.

**Other hosts.** Hosts that support [Agent Skills](https://agentskills.io/specification) can use the [skill folder](../skills/askslice) in the same archive. The [root skill](../SKILL.md) carries the same instructions with adjusted relative links. A client that reads text can use them without any runtime. Full automatic file checks use Node.js 20+ or the connected MCP tools. For desktop clients requiring the MCP Bundle suffix, rename a copy of the same flat `AskSlice.zip` to `AskSlice.mcpb`. The package is unsigned. Some organizations disallow unsigned extensions.

## Standard MCP configuration

For hosts with local MCP support, run `node` with an absolute path to the bundled server. No separate package is needed.

```json
{
  "mcpServers": {
    "askslice": {
      "command": "node",
      "args": ["/absolute/path/to/askslice/server.cjs"]
    }
  }
}
```

The server only uses supplied text by default. To let it read one authorized ZIP or JSON project, append `"--bundle", "/absolute/path/selected.zip"` to `args`. Omit `files` on a call to read that bundle. It is reloaded each time. To skip an attached bundle for a conversation-only handoff, pass `files: []`. Updated copies are returned to the host. The original bundle remains unchanged.

Existing users pointing to `mcp.cjs` can change the entry to `server.cjs` and restart for the eleventh tool. The two entry points share the original ten tools.

## Optional remote hosting

Remote HTTP and OpenAPI provide the ten original tools only. Use a local server or a script-capable skill host for the new audit.

This is only for someone running a private connector. No server is pre-deployed. Use the same checkout for clients supporting remote MCP or OpenAPI with a custom Bearer header. OAuth-only clients require a compatible authentication gateway.

1. Supply a separate private random `ASKSLICE_TOKEN` of at least 24 characters through your server's secret manager. Keep it out of URLs, logs and source control.
2. Run `node http.cjs`. The default listener is `127.0.0.1:8787`. For remote service set `ASKSLICE_ORIGIN` to your canonical HTTPS origin without a trailing slash and run a TLS reverse proxy on the same machine. Set `PORT` if needed.
3. Restrict access, forward Authorization and MCP headers, limit requests and disable request body logging. The adapter rejects other browser origins and reads no local project files.
4. Connect to `/mcp` for Streamable HTTP or import `/openapi.json` into a tool builder. The schema is publicly readable. The tool endpoints require the Bearer token. The [repository schema](openapi.json) uses an example hostname. The live schema uses the configured origin.

Test with synthetic text first. Remote mode sends selected material to the server. The host may limit uploads or tools. Self-hosting cannot enable a feature the AI client does not offer.
