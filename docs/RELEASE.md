## 交付前，先问一句“还有哪条没验收？”

在已启用 AskSlice 的助手里发送 **“用 AskSlice 逐条验收，列出证据和待跟进事项。”**

- 按要求编号，区分文件条件符合、未检查、报告失败和仅报告通过。
- 动手前记录要保护的文件。再次验收时发现内容变化，或标出缺失的材料。
- 把报告关联到具体文件。文件修改后提醒复查，保留失败记录和纠错提醒。同一份代码收到相反的通过和失败报告时，列出冲突。
- 带着验收记录换助手。记录由你保管，默认不写入磁盘。

| 使用入口 | 安装包 |
| --- | --- |
| 豆包「工作」等支持上传技能的客户端 | [AskSlice-Skill.zip](https://github.com/xl374/askslice/releases/download/v0.3.0/AskSlice-Skill.zip) |
| 编程助手、本地 MCP | [AskSlice.zip](https://github.com/xl374/askslice/releases/download/v0.3.0/AskSlice.zip) |

**升级提示**　更新技能或插件后新开对话。手动配置的本地 MCP 请把入口从 `mcp.cjs` 改为 `server.cjs`。旧入口和 HTTP 保留原有 10 个工具。新版文件验收需要本地 MCP 或支持 Node.js 20+ 的技能运行环境。

**测试范围**　发送“用 AskSlice 验收自检”，预期看到“保护文件已变”和“记录过期”。v0.2.1 的豆包接力自检有通过记录，v0.3.0 的验收自检仍待豆包端确认。插件不会仅凭 AI 的描述判定测试、登录或发布成功。

## Review the work before calling it done

Ask **“Use AskSlice to review every requirement, show the evidence and list outstanding work.”**

Use the skill ZIP for Agent Skills hosts or the coding ZIP for local MCP. The new `askslice_audit` tool checks selected text, flags drift against an earlier baseline and preserves attributed reports and lessons across handoffs. Reports remain unverified. A strict local mode can fail CI for unmet file conditions.

For manually configured local MCP, switch to `server.cjs`. Classic MCP and HTTP retain ten tools. The standalone audit needs a Node.js 20+ runner. Try **“Run the AskSlice audit self-check.”** The new audit has not been confirmed inside Doubao Work.

[安装 / Install](https://github.com/xl374/askslice/blob/v0.3.0/docs/INSTALL.md) · [验收示例 / Examples](https://github.com/xl374/askslice/blob/v0.3.0/docs/AUDIT.md)
