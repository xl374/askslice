#!/usr/bin/env node
'use strict'
// All clients consume this folder. Leave permissions and trust prompts to the
// client's own installer. Never change a client's settings file ourselves.
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { createInterface } = require('node:readline/promises')

const clients = [
  {
    id: 'codex',
    title: 'Codex',
    commands: [
      ['plugin', 'marketplace', 'add', '.'],
      ['plugin', 'add', 'askslice@askslice-tools'],
    ],
  },
  {
    id: 'claude',
    title: 'Claude Code',
    commands: [['plugin', 'install', 'askslice', '--marketplace', './']],
  },
  { id: 'gemini', title: 'Gemini CLI', commands: [['extensions', 'install', '.']] },
  { id: 'qwen', title: 'Qwen Code', commands: [['extensions', 'install', '.']] },
]

function findClients(search = process.env.PATH || '', platform = process.platform) {
  const win = platform === 'win32'
  const dirs = search
    .split(path.delimiter)
    .filter((d) => path.isAbsolute(d) && path.resolve(d) !== __dirname)
  const found = []
  for (const client of clients) {
    const names = win ? [client.id + '.exe', client.id + '.cmd'] : [client.id]
    const binary = dirs
      .flatMap((d) => names.map((n) => path.join(d, n)))
      .find((p) => {
        try {
          fs.accessSync(p, fs.constants.X_OK)
          return fs.statSync(p).isFile()
        } catch {
          return false
        }
      })
    if (binary) found.push({ ...client, binary })
  }
  return found
}
function choose(input, list) {
  const s = input.trim().toLowerCase()
  if (!s) return []
  if (s === 'a' || s === 'all' || s === '全部') return list
  const positions = [...new Set(s.split(/[,\s，]+/))]
  if (positions.some((n) => !/^[1-9]\d*$/.test(n) || !list[Number(n) - 1])) throw Error('selection')
  return positions.map((n) => list[Number(n) - 1])
}
function install(client, run = spawnSync) {
  const options = { stdio: 'inherit', cwd: __dirname, shell: false }
  for (const args of client.commands) {
    let result
    if (process.platform === 'win32' && client.binary.endsWith('.cmd')) {
      // cmd is needed only for the .cmd shims installed by npm on Windows.
      // All argument tokens are fixed here. A user-provided path never becomes a command.
      if (/[%!^&|<>"\r\n]/.test(client.binary)) return false
      const cmd = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'cmd.exe')
      result = run(
        cmd,
        ['/d', '/s', '/v:off', '/c', '""' + client.binary + '" ' + args.join(' ') + '"'],
        { ...options, windowsVerbatimArguments: true }
      )
    } else result = run(client.binary, args, options)
    if (result.error || result.status !== 0) return false
  }
  return true
}
async function main() {
  const args = process.argv.slice(2)
  const zh =
    args.includes('--zh') ||
    (!args.includes('--en') && /^zh/i.test(Intl.DateTimeFormat().resolvedOptions().locale))
  const say = (cn, en) => (zh ? cn : en)
  if (
    args.some((s) => !['--zh', '--en', '--check', '--help'].includes(s)) ||
    args.includes('--help')
  ) {
    console.log('node setup.cjs [--check] [--zh | --en]')
    return
  }
  console.log('AskSlice  ' + require('./package.json').version)
  if (Number(process.versions.node.split('.')[0]) < 20)
    throw Error(say('需要 Node.js 20 或更新版本。', 'Use Node.js 20 or later.'))
  const list = findClients()
  if (!list.length) {
    console.log(
      say(
        '未发现支持的编程客户端。可以打开 README.zh-CN.md，复制第一段话到聊天里使用。',
        'No supported CLI found. Copy the first message in README.md into your chat.'
      )
    )
    return
  }
  for (const [i, c] of list.entries()) console.log(`  ${i + 1}. ${c.title}   ${c.binary}`)
  if (args.includes('--check')) return
  if (!process.stdin.isTTY)
    throw Error(say('请在交互式终端中运行安装命令。', 'Run setup in an interactive terminal.'))
  console.log(
    say(
      '将通过所选客户端安装当前目录中的插件。请先检查上面的程序路径。',
      'The selected clients will install this plugin folder. Check the program paths above.'
    )
  )
  const terminal = createInterface({ input: process.stdin, output: process.stdout })
  let targets = []
  try {
    const answer = await terminal.question(
      say(
        '输入编号安装，多个用逗号分隔。A 全部安装，回车取消  ',
        'Choose numbers separated by commas, A for all, or Enter to cancel  '
      )
    )
    targets = choose(answer, list)
  } catch {
    console.log(say('已取消，未修改设置。', 'Canceled. No changes made.'))
    return
  } finally {
    terminal.close()
  }
  let success = 0
  for (const c of targets) {
    console.log('\n' + c.title)
    if (install(c)) success++
    else {
      process.exitCode = 1
      console.error(
        say(
          '客户端没有完成安装。请检查上面的提示。',
          'The client did not complete installation. See its output above.'
        )
      )
    }
  }
  if (success)
    console.log(
      say(
        '重新打开已安装的助手，试着说：「用 AskSlice 接力」。',
        'Reopen the installed client and say “Use AskSlice for a handoff.”'
      )
    )
}
module.exports = { findClients, choose, install }
if (require.main === module)
  main().catch((e) => {
    console.error(e.message)
    process.exitCode = 1
  })
