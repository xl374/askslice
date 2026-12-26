'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { audit } = require('../skills/askslice/audit/audit.cjs')
const { run } = require('../skills/askslice/audit/run.cjs')
const { call } = require('../skills/askslice/scripts/tools.cjs')
const { dispatch } = require('../server.cjs')
const files = (text = 'AskSlice') => [{ path: 'README.md', text }]
const show = {
  id: 'show',
  title: '写上版本号',
  kind: 'contains',
  path: 'README.md',
  value: '0.3.0',
}
const hide = { ...show, id: 'hide', title: '不要写版本号', kind: 'excludes' }
const phone = { id: 'phone', title: '手机验收', watch: ['README.md'] }
const progress = { id: 'phone', done: '准备好手机', next: '用手机打开首页' }
const reason = '用户要求移除版本号'
const change = { id: 'show', replaceWith: hide, reason }
const protect = { id: 'lock', kind: 'unchanged', title: 'Keep original', path: 'LICENSE' }
const license = (text = 'MIT') => [{ path: 'LICENSE', text }]
const history = () => audit({ requirements: [show, phone], files: files('AskSlice 0.3.0') })
const fail = { id: 'phone', source: 'user', outcome: 'fail', detail: 'Buttons overlap' }
const brief = (record, extra = {}) =>
  audit({ view: 'brief', record, language: 'zh', files: files(), ...extra })
const clone = (x) => JSON.parse(JSON.stringify(x))

test('imports a legacy audit and removes only the replaced rule from acceptance', () => {
  const { record } = history()
  assert.equal(record.format, 'AskSlice/audit/1')
  const original = clone(record)
  const now = audit({ record, files: files(), changes: [change], language: 'zh' })
  assert.deepEqual(record, original)
  assert.deepEqual(
    now.rows.map((r) => r.id),
    ['phone', 'hide']
  )
  assert.deepEqual(now.next, ['phone'])
  assert.equal(now.matched, 1)
  assert.match(now.summary, /show → hide/)
  assert.doesNotMatch(now.summary, /写上版本号/)
  assert.match(now.summary, /不含 "0.3.0"/)
  assert.equal(now.record.history[0].reason, reason)
  assert.equal(now.record.format, 'AskSlice/audit/2')
  assert.deepEqual(audit({ record: clone(now.record), files: files('0.3.0') }).next, [
    'phone',
    'hide',
  ])
})
test('retired and unknown IDs cannot be reused, mutated twice or given reports', () => {
  const { record } = history()
  const replaced = audit({ record, changes: [change] }).record
  for (const bad of [
    { ...change, replaceWith: phone },
    { ...change, replaceWith: show },
    { ...change, reason: ' ' },
    { ...change, cancel: true },
    { id: 'show', reason },
    { id: 'show', reason, cancel: false },
    { ...change, id: 'typo' },
    { ...change, replaceWith: null },
  ])
    assert.throws(() => audit({ record, changes: [bad] }))
  assert.throws(() => audit({ record, changes: [change, change] }))
  assert.throws(() => audit({ record: replaced, requirements: [show] }))
  assert.throws(() => audit({ record: replaced, changes: [{ id: 'show', reason, cancel: true }] }))
  assert.throws(() =>
    audit({
      record,
      changes: [{ id: 'phone', reason, cancel: true }],
      reports: [fail],
      files: files(),
    })
  )
})
test('no automatic cancellation when a new rule conflicts with a prior one', () => {
  const r = audit({ record: history().record, requirements: [hide], files: files() })
  assert.deepEqual(r.next, ['show', 'phone'])
  assert.equal(r.rows.length, 3)
})
test('revision chains and cancellation survive round trips and reject forged edges', () => {
  const a = audit({ record: history().record, changes: [change] })
  const b = audit({
    record: a.record,
    changes: [{ id: 'hide', reason, replaceWith: { ...hide, id: 'short' } }],
  })
  const c = audit({ record: b.record, changes: [{ id: 'short', reason, cancel: true }] })
  assert.deepEqual(audit({ record: clone(c.record) }).next, ['phone'])
  for (const edge of [
    { id: 'bad', reason, replacedBy: null },
    { id: 'phone', reason, replacedBy: 'phone' },
    { id: 'phone', reason, replacedBy: 'show' },
    { id: 'show', reason, replacedBy: 'other' },
  ]) {
    const corrupt = clone(c.record)
    corrupt.history.push(edge)
    assert.throws(() => audit({ record: corrupt }))
  }
  const downgraded = { ...c.record, format: 'AskSlice/audit/1' }
  assert.throws(() => audit({ record: downgraded }))
})
test('a cancelled last requirement is not a green strict check', () => {
  const { record } = audit({ requirements: [phone] })
  const input = { record, changes: [{ id: 'phone', reason: 'out of scope', cancel: true }] }
  const { result, code } = run(['--strict', '--files', 'LICENSE'], input)
  assert.equal(code, 1)
  assert.equal(result.rows.length, 0)
  assert.match(result.summary, /No active/)
  assert.match(brief(result.record).note, /没有有效要求/)
  assert.deepEqual(audit({ record: result.record, requirements: [show] }).next, ['show'])
})
test('same-path protection keeps the first baseline even across cancellation and re-add', () => {
  const { record } = audit({ requirements: [protect], files: license() })
  const replacement = { ...protect, id: 'new' }
  const changed = audit({
    record,
    changes: [{ id: 'lock', reason, replaceWith: replacement }],
    files: license('new'),
  })
  assert.equal(changed.rows[0].status, 'changed')
  const removed = audit({ record, changes: [{ id: 'lock', reason, cancel: true }] })
  const again = audit({
    record: removed.record,
    requirements: [replacement],
    files: license('new'),
  })
  assert.equal(again.rows[0].status, 'changed')
  assert.equal(again.record.baselines[0].hash, again.record.baselines[1].hash)
  assert.equal(audit({ record: again.record, files: license() }).matched, 1)
})
test('a pause follows the active task, clears on cancellation or completion and never reappears', () => {
  const paused = audit({ record: history().record, progress, files: files() })
  const next = audit({ record: clone(paused.record), files: files() })
  assert.equal(next.resume.next, progress.next)
  assert.deepEqual(next.record.progress, paused.record.progress)
  const cleared = audit({ record: next.record, progress: null })
  assert.equal(cleared.record.progress, null)
  assert.throws(() => audit({ record: next.record, progress: { ...progress, id: 'invalid' } }))
  const swapped = audit({ record: next.record, changes: [{ id: 'phone', reason, cancel: true }] })
  assert.equal(swapped.record.progress, null)
  assert.doesNotMatch(swapped.summary, /用手机打开首页/)
  const open = audit({
    requirements: [show],
    files: files(),
    progress: { ...progress, id: 'show' },
  })
  const done = audit({ record: open.record, files: files('0.3.0') })
  assert.equal(done.resume, null)
  assert.equal(done.record.progress, null)
  assert.equal(audit({ record: done.record, files: files() }).resume.reason, 'mismatch')
})
test('drift and conflicts override a saved step, including in the compact note', () => {
  const initial = audit({
    requirements: [protect, phone],
    files: [...license(), ...files()],
    progress,
    reports: [fail],
  })
  const changed = audit({ record: initial.record, files: [...license('changed'), ...files()] })
  assert.equal(changed.resume.id, 'lock')
  assert.equal(changed.resume.reason, 'changed')
  assert.doesNotMatch(
    brief(changed.record, { files: [...license('changed'), ...files()] }).note,
    /用手机打开首页/
  )
  const stale = audit({ record: initial.record, files: [...license(), ...files('edit')] })
  assert.equal(stale.resume.reason, 'stale')
  const conflict = audit({
    record: initial.record,
    files: [...license(), ...files()],
    reports: [{ ...fail, outcome: 'pass', detail: 'OK' }],
  })
  assert.equal(conflict.resume.reason, 'conflict')
  assert.match(brief(conflict.record, { files: [...license(), ...files()] }).note, /报告冲突/)
})
test('same-file past failures are reminders, never inherited verdicts', () => {
  const base = audit({ requirements: [phone], reports: [fail], files: files() })
  const updated = audit({
    record: base.record,
    changes: [{ id: 'phone', reason, replaceWith: { ...phone, id: 'mobile' } }],
    requirements: [{ ...phone, id: 'unrelated', watch: ['other.md'] }],
    files: files(),
  })
  assert.deepEqual(updated.reminders, [
    { id: 'mobile', from: 'phone', source: 'user', detail: 'Buttons overlap' },
  ])
  assert.deepEqual(
    updated.rows.map((r) => r.status),
    ['pending', 'pending']
  )
  assert.equal(updated.record.reports[0].id, 'phone')
  assert.match(brief(updated.record).note, /Buttons overlap/)
  assert.equal(
    audit({
      record: base.record,
      changes: [{ id: 'phone', reason, cancel: true }],
      requirements: [{ ...phone, id: 'other', watch: ['new.md'] }],
    }).reminders.length,
    0
  )
})
test('compact output can be pasted into the original resume tool without private history', () => {
  const prior = audit({ requirements: [phone, show, protect], files: [...files(), ...license()] })
  const updated = audit({
    record: prior.record,
    progress,
    changes: [change],
    files: [...files(), ...license()],
    lessons: ['不要误写负责人', '不要误写负责人', 'password=secret123'],
  })
  const compact = brief(updated.record, { files: [...files(), ...license()] })
  assert.equal(compact.redacted, true)
  assert.equal(compact.record, undefined)
  assert.equal(compact.openCount, 1)
  assert.doesNotMatch(compact.note, /secret123|0\.3\.0|写上版本号|用户要求移除|[0-9a-f]{64}/)
  assert.match(compact.note, /Keep original/)
  assert.match(compact.note, /不要写版本号/)
  assert.equal(compact.note.match(/不要误写负责人/g).length, 1)
  const restored = call('askslice_resume', { note: compact.note })
  assert.match(restored.next, /用手机打开首页/)
  assert.notEqual(restored.verification, 'verified')
})
test('a brief limits outstanding items, marks omissions and is read-only', () => {
  const { record } = audit({
    requirements: Array.from({ length: 100 }, (_, i) => ({ id: 'r' + i, title: 'task ' + i })),
  })
  const data = brief(record)
  assert.equal(data.openCount, 100)
  assert.equal(data.omitted, 95)
  assert.match(data.note, /95/)
  assert.ok(data.note.length < 500)
  for (const key of ['changes', 'progress', 'reports', 'lessons', 'requirements']) {
    assert.throws(() => brief(record, { [key]: [] }))
    assert.throws(() => run(['--resume'], { record, [key]: [] }))
  }
  assert.throws(() => run(['--strict', '--brief', '--files', 'LICENSE'], { record }))
  assert.throws(() => audit({ view: 'invalid', record }))
})
test('CLI resume, MCP and skill share current requirements and progress', () => {
  const start = history()
  const updated = dispatch({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: 'askslice_audit',
      arguments: {
        record: start.record,
        files: files(),
        changes: [change],
        progress,
        language: 'zh',
      },
    },
  }).result.structuredContent
  assert.deepEqual(updated.next, ['phone'])
  const reloaded = run(['--resume'], updated).result
  assert.equal(reloaded.record.history.length, 1)
  assert.equal(reloaded.rows.find((r) => r.id === 'hide').status, 'missing')
  assert.equal(
    run(['--brief', '--resume'], updated).result.note,
    brief(updated.record, { files: [] }).note
  )
})
test('a pause watches selected files before the first report exists', () => {
  const { record } = audit({ requirements: [phone], files: files(), progress })
  assert.equal(audit({ record }).resume.reason, 'missing')
  const shifted = audit({ record, files: files('different') })
  assert.equal(shifted.resume.reason, 'stale')
  const note = brief(record, { files: files('different') }).note
  assert.doesNotMatch(note, /准备好手机|用手机打开首页/)
  assert.match(note, /重测/)
  assert.equal(audit({ record, files: files() }).resume.next, progress.next)
  assert.throws(() => audit({ requirements: [phone], progress }))
  assert.throws(() => audit({ record: { ...record, progress: { ...progress, hashes: [] } } }))
})
