#!/usr/bin/env node
'use strict'
// Local CLI only. Never import this file from MCP, HTTP or an inline tool.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { spawnSync } = require('node:child_process')
const { validPath, validate, MAX_FILES, MAX_FILE } = require('../scripts/core.cjs')
const { compare, isTest } = require('./compare.cjs')

function snapshot(folder) {
  const root = path.resolve(folder)
  if (fs.realpathSync(root) !== root) throw Error('Use unlinked snapshot directories')
  const files = []
  let entries = 0
  function visit(dir) {
    const full = path.join(root, dir)
    for (const name of fs.readdirSync(full)) {
      const relative = dir + name
      if (++entries > 500 || !validPath(relative))
        throw Error('Use small, curated text snapshots without hidden or excluded paths')
      const target = path.join(root, relative)
      const info = fs.lstatSync(target)
      if (info.isDirectory()) visit(relative + '/')
      else {
        if (
          !info.isFile() ||
          info.nlink !== 1 ||
          info.size > MAX_FILE * 4 ||
          files.length >= MAX_FILES
        )
          throw Error('Select small regular files without links')
        const text = new TextDecoder('utf8', { fatal: true, ignoreBOM: true }).decode(
          fs.readFileSync(target)
        )
        files.push({ path: relative, text })
        validate(files)
      }
    }
  }
  visit('')
  return files
}

function execute(files) {
  validate(files)
  const tests = files
    .filter((f) => isTest(f.path))
    .map((f) => f.path)
    .sort()
  if (!tests.length) throw Error('Expected *.test.js, *.spec.js or corresponding cjs/mjs tests')
  if (tests.some((p) => /[\[\]{}()!+@]/.test(p))) throw Error('Use simple test file paths')
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'askslice-replay-'))
  try {
    for (const file of files) {
      const target = path.join(tmp, file.path)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.writeFileSync(target, file.text, { flag: 'wx' })
    }
    const reporter = pathToFileURL(require.resolve('./reporter.cjs')).href
    const env = { NODE_PATH: '', HOME: tmp, TMPDIR: tmp, TEMP: tmp, TMP: tmp }
    if (process.platform === 'win32') env.SystemRoot = process.env.SystemRoot
    const result = spawnSync(
      process.execPath,
      ['--test', '--test-reporter=' + reporter, ...tests.map((name) => './' + name)],
      {
        cwd: tmp,
        shell: false,
        timeout: 30000,
        killSignal: 'SIGKILL',
        env,
        encoding: 'utf8',
        maxBuffer: 1024 * 1024,
      }
    )
    if (result.error || ![0, 1].includes(result.status))
      throw Error('Replay unavailable or timed out')
    let rows
    try {
      rows = JSON.parse(result.stdout)
    } catch {
      throw Error('Incomplete test output')
    }
    if (!Array.isArray(rows) || !rows.length || !tests.every((p) => rows.some((r) => r.file === p)))
      throw Error('Missing test events')
    const seen = new Set()
    for (const row of rows) {
      const key = identity(row)
      if (
        !tests.includes(row.file) ||
        !row.name ||
        seen.has(key) ||
        row.name === row.file ||
        row.name === path.join(tmp, row.file)
      )
        throw Error('Expected unique named tests declared in their test files')
      seen.add(key)
    }
    const failed = rows.some((r) => ['assertion', 'error'].includes(r.status))
    if (failed !== Boolean(result.status)) throw Error('Inconsistent test exit status')
    return rows
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}
const identity = (row) => JSON.stringify([row.file, row.name])
const code = (files) => files.filter((f) => !isTest(f.path))
const suite = (files) => files.filter((f) => isTest(f.path))
function assess(original, replayed, probe, current, scope, zh) {
  const issues = []
  const evidence = []
  if (scope.outside.length) issues.push('outside_scope')
  if (scope.tests.length) issues.push('test_files_changed')
  function compareRuns(left, right, label) {
    const after = new Map(right.map((row) => [identity(row), row.status]))
    for (const row of left) {
      const status = after.get(identity(row))
      if (row.status === 'assertion' && status === 'pass')
        evidence.push({ suite: label, file: row.file, name: row.name })
      if (!status) issues.push('missing_case')
    }
  }
  compareRuns(original, replayed, 'original')
  if (scope.tests.length) compareRuns(probe, current, 'current')
  const names = new Set(current.map(identity))
  const missing = original.filter((r) => !names.has(identity(r)))
  if (missing.length) issues.push('missing_case')
  if (
    [...original, ...replayed, ...probe, ...current].some((r) =>
      ['skip', 'todo'].includes(r.status)
    )
  )
    issues.push('skipped_or_todo')
  if ([...original, ...probe].some((r) => r.status === 'error')) issues.push('baseline_error')
  if (replayed.some((r) => r.status !== 'pass')) issues.push('original_suite_not_passing')
  if (!current.length || current.some((r) => r.status !== 'pass'))
    issues.push('current_suite_not_passing')
  if (!evidence.length) issues.push('no_reproduction')
  const status = issues.length ? 'review' : 'observed'
  const reasons = {
    outside_scope: ['Changes outside allowed paths', '有文件超出允许修改的范围'],
    test_files_changed: ['Check the changed test files', '测试文件发生变化，请核对修改原因'],
    missing_case: ['A test disappeared or was renamed', '测试消失或改名'],
    skipped_or_todo: ['A test was skipped or marked TODO', '有测试被跳过或标为待办'],
    baseline_error: ['An error prevented a clean baseline', '旧代码运行时发生非断言错误'],
    original_suite_not_passing: ['Original tests did not all pass', '原测试在新代码上未全部通过'],
    current_suite_not_passing: ['Current tests missing or incomplete', '当前测试缺失或未全部通过'],
    no_reproduction: ['No assertion failed then passed', '没有复现先失败后通过的断言'],
  }
  const flags = [...new Set(issues)]
  const summary = [
    status === 'observed'
      ? zh
        ? '观察到断言从失败变为通过，仅限所选测试。'
        : 'Observed assertion failure then pass in selected tests.'
      : zh
        ? '需要复核，暂不建议交付。'
        : 'Review needed before delivery.',
    (zh ? '原测试在修改前后通过数 ' : 'Original tests passing before and after ') +
      [original, replayed]
        .map((rs) => rs.filter((r) => r.status === 'pass').length + '/' + rs.length)
        .join(' → '),
    (zh ? '修改后当前测试通过数 ' : 'Current tests passing after ') +
      current.filter((r) => r.status === 'pass').length +
      '/' +
      current.length,
    ...scope.summary.split('\n').slice(1),
    ...flags.map((key) => reasons[key][zh ? 1 : 0]),
    (zh ? '消失的测试 ' : 'Missing tests ') + JSON.stringify(missing.map((r) => r.name)),
  ].join('\n')
  return {
    status,
    summary,
    issues: flags,
    evidence,
    missing,
    changes: scope.changes,
    outside: scope.outside,
    tests: scope.tests,
    runs: { original, replayed, probe, current },
  }
}

function main(args) {
  const zh = args[0] === '--zh'
  if (zh) args = args.slice(1)
  if (args[0] !== '--run-trusted' || args[3] !== '--allow')
    throw Error('Usage: node replay.cjs [--zh] --run-trusted BEFORE AFTER --allow [path ...]')
  const before = snapshot(args[1])
  const after = snapshot(args[2])
  const scope = compare(before, after, args.slice(4), zh ? 'zh' : 'en')
  const original = execute(before)
  const replayed = execute([...code(after), ...suite(before)])
  const probe = !scope.tests.length
    ? original
    : suite(after).length
      ? execute([...code(before), ...suite(after)])
      : []
  const current = !scope.tests.length ? replayed : suite(after).length ? execute(after) : []
  return assess(original, replayed, probe, current, scope, zh)
}
if (require.main === module) {
  try {
    const report = main(process.argv.slice(2))
    console.log(JSON.stringify(report, null, 2))
    process.exitCode = report.status === 'observed' ? 0 : 1
  } catch (e) {
    console.error(e.message)
    process.exitCode = 2
  }
}
module.exports = { main, snapshot }
