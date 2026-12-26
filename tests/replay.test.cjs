'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { main, snapshot } = require('../skills/askslice/audit/replay.cjs')
const { audit } = require('../skills/askslice/audit/audit.cjs')
const { run } = require('../skills/askslice/audit/run.cjs')
const file = (path, text = 'private content') => ({ path, text })
const input = {
  view: 'compare',
  before: [file('old.js'), file('a.test.js')],
  files: [file('new.js'), file('a.test.js', 'edited')],
  allow: ['new.js'],
  language: 'zh',
}
test('compare reports exact additions, deletions and edited tests without source bodies', () => {
  const r = audit(input)
  assert.deepEqual(r.outside, ['a.test.js', 'old.js'])
  assert.deepEqual(r.tests, [{ path: 'a.test.js', kind: 'modified' }])
  assert.deepEqual(
    r.changes.map((c) => c.kind),
    ['modified', 'added', 'deleted']
  )
  assert.match(r.summary, /未运行测试/)
  assert.doesNotMatch(JSON.stringify(r), /private content|edited/)
})
test('comparison is text only, requires an explicit scope and rejects mixed modes', () => {
  for (const extra of [
    { allow: undefined },
    { allow: ['*'] },
    { allow: ['absent'] },
    { files: [] },
    { before: [file('../bad')] },
    { record: {} },
    { reports: [] },
    { run: true },
    { command: 'node' },
  ])
    assert.throws(() => audit({ ...input, ...extra }))
  for (const mode of ['--strict', '--resume', '--brief']) assert.throws(() => run([mode], input))
  assert.throws(() => audit({ ...input, view: 'full' }))
  assert.throws(() => main(['a', 'b', '--allow']))
})
const bug = 'module.exports = q => q || 1'
const fix = 'module.exports = q => q ?? 1'
const checks = `const test = require('node:test')
const assert = require('node:assert/strict')
const count = require('./cart.cjs')
test('zero', () => assert.equal(count(0), 0))
test('two', () => assert.equal(count(2), 2))
`
function fixture(t, code = fix, suite = checks, original = checks) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'askslice-tests-')))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const before = path.join(root, 'before'),
    after = path.join(root, 'after')
  for (const [dir, body, tests] of [
    [before, bug, original],
    [after, code, suite],
  ]) {
    fs.mkdirSync(dir)
    fs.writeFileSync(path.join(dir, 'cart.cjs'), body)
    if (tests !== null) fs.writeFileSync(path.join(dir, 'cart.test.cjs'), tests)
  }
  return {
    before,
    after,
    run: () => main(['--zh', '--run-trusted', before, after, '--allow', 'cart.cjs']),
  }
}
test('old and new use the same test, the failing assertion becomes a pass', (t) => {
  const { before, after, run } = fixture(t)
  const r = run()
  assert.equal(r.status, 'observed')
  assert.deepEqual(r.evidence, [{ suite: 'original', file: 'cart.test.cjs', name: 'zero' }])
  assert.match(r.summary, /1\/2 → 2\/2/)
  assert.equal(fs.readFileSync(path.join(before, 'cart.cjs'), 'utf8'), bug)
  assert.equal(fs.readFileSync(path.join(after, 'cart.cjs'), 'utf8'), fix)
})
test('changing the expected value cannot conceal the old failure', (t) => {
  const r = fixture(t, bug, checks.replace('count(0), 0', 'count(0), 1')).run()
  assert.equal(r.status, 'review')
  assert.ok(r.runs.current.every((row) => row.status === 'pass'))
  assert.ok(r.issues.includes('original_suite_not_passing'))
  assert.ok(r.issues.includes('no_reproduction'))
})
test('swapping a case with the same test count still reports the missing one', (t) => {
  const r = fixture(
    t,
    bug,
    checks.replace("'zero'", "'one'").replace('count(0), 0', 'count(1), 1')
  ).run()
  assert.deepEqual(
    r.missing.map((row) => row.name),
    ['zero']
  )
  assert.ok(r.issues.includes('missing_case'))
})
test('skipping a test is not counted as success', (t) => {
  const r = fixture(t, bug, checks.replace("test('zero'", "test.skip('zero'")).run()
  assert.ok(r.issues.includes('skipped_or_todo'))
  assert.equal(r.status, 'review')
})
test('deleting all test files preserves the original replay and flags the deletion', (t) => {
  const r = fixture(t, fix, null).run()
  assert.equal(r.missing.length, 2)
  assert.equal(r.tests[0].kind, 'deleted')
  assert.ok(r.issues.includes('current_suite_not_passing'))
})
test('a new regression test can reproduce a bug while test edits still need review', (t) => {
  const r = fixture(
    t,
    fix,
    checks,
    checks
      .split('\n')
      .filter((line) => !line.includes("'zero'"))
      .join('\n')
  ).run()
  assert.equal(r.status, 'review')
  assert.equal(r.evidence[0].suite, 'current')
  assert.deepEqual(r.missing, [])
  assert.ok(r.issues.includes('test_files_changed'))
})
test('unexpected source edits require review even when the fix works', (t) => {
  const f = fixture(t)
  fs.writeFileSync(path.join(f.after, 'login.cjs'), '// unrelated')
  const r = f.run()
  assert.deepEqual(r.issues, ['outside_scope'])
  assert.deepEqual(r.outside, ['login.cjs'])
})
test('a runtime error is not a reproduced assertion failure', (t) => {
  const f = fixture(t)
  fs.writeFileSync(
    path.join(f.before, 'cart.cjs'),
    'module.exports = () => { throw Error("bad setup") }'
  )
  const r = f.run()
  assert.ok(r.issues.includes('baseline_error'))
  assert.deepEqual(r.evidence, [])
})
test('reject excluded files, hard links and ambiguous case names', (t) => {
  const f = fixture(t, fix, checks.replace("'two'", "'zero'"), checks.replace("'two'", "'zero'"))
  assert.throws(f.run, /unique named/)
  fs.linkSync(path.join(f.after, 'cart.cjs'), path.join(f.after, 'linked.cjs'))
  assert.throws(() => snapshot(f.after), /links/)
  fs.writeFileSync(path.join(f.before, '.env'), 'hidden')
  assert.throws(() => snapshot(f.before), /hidden/)
})
