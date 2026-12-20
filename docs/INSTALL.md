# One package · 一个安装包


## Which hosts accept the plugin

| Host | Plugin form | Text handoff |
| --- | --- | --- |
| Codex CLI, Claude Code, Gemini CLI, Qwen Code | Yes, tested | Yes |
| Editors and clients that load a local MCP server | Yes | Yes |
| Doubao, ChatGPT, Claude and other phone apps | No, the app offers no local plugin entry | Yes |

A phone app that cannot install the plugin is not a bug. Use the copyable message in either README; the note works in any chat that reads text.

[中文首页](../README.zh-CN.md) · [English](../README.md)

**手机聊天只要一段文字。** 如果只想换一个 AI 继续工作，复制[中文首页第一段可复制的文字](../README.zh-CN.md#我只是想换个-ai-接着聊)，不需要做下面的安装。普通对话不会因此获得读取本地文件或运行程序的权限。

**For a chat-only client**, use the [copyable message](../README.md#i-just-want-to-continue-my-chat-with-another-ai). This is a portable conversation instruction. File checks require a host with tools or script execution.

## Install from the same folder

Extract `AskSlice.zip` into its own directory or use a clean checkout. Keep the directory in place. Some clients retain a link to it. To detect available developer clients without changing anything:

```sh
node setup.cjs --check
```

Run `node setup.cjs` to install. Use `node setup.cjs --zh` for Chinese prompts. The script looks for supported command-line clients on PATH, shows their executable paths, then waits for a choice. Enter a number, several comma-separated numbers, or `A`. Press Enter without typing to cancel. The installer calls the official commands, without editing your settings files directly or accepting the clients' trust prompts for you.

Make sure this is the directory you intended to trust. The clients can run plugin code. Use a clean checkout that contains no private project files.

## Verification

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
      "args": ["/absolute/path/to/askslice/mcp.cjs"]
    }
  }
}
```

The server only uses supplied text by default. To let it read one authorized ZIP or JSON project, append `"--bundle", "/absolute/path/selected.zip"` to `args`. Omit `files` on a call to read that bundle. It is reloaded each time. To skip an attached bundle for a conversation-only handoff, pass `files: []`. Updated copies are returned to the host. The original bundle remains unchanged.

## Optional remote hosting

This is only for someone running a private connector. No server is pre-deployed. Use the same checkout for clients supporting remote MCP or OpenAPI with a custom Bearer header. OAuth-only clients require a compatible authentication gateway.

1. Supply a separate private random `ASKSLICE_TOKEN` of at least 24 characters through your server's secret manager. Keep it out of URLs, logs and source control.
2. Run `node http.cjs`. The default listener is `127.0.0.1:8787`. For remote service set `ASKSLICE_ORIGIN` to your canonical HTTPS origin without a trailing slash and run a TLS reverse proxy on the same machine. Set `PORT` if needed.
3. Restrict access, forward Authorization and MCP headers, limit requests and disable request body logging. The adapter rejects other browser origins and reads no local project files.
4. Connect to `/mcp` for Streamable HTTP or import `/openapi.json` into a tool builder. The schema is publicly readable. The tool endpoints require the Bearer token. The [repository schema](openapi.json) uses an example hostname. The live schema uses the configured origin.

Test with synthetic text first. Remote mode sends selected material to the server. The host may limit uploads or tools. Self-hosting cannot enable a feature the AI client does not offer.
