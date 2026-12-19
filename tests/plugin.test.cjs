const test = require('node:test')
const assert = require('node:assert/strict')
const { selected } = require('../skills/askslice/scripts/ask.cjs')
const { rpc } = require('../mcp.cjs')
const { tools, call } = require('../skills/askslice/scripts/tools.cjs')
const { openapi } = require('../http.cjs')
const files = [
  { path: 'lib/a.ts', text: 'const n = q || 1;\n' },
  { path: '中文.txt', text: '数量为零' },
]
const run = (op, opts = {}) => call('askslice_' + op, { files, ...opts })
const { versions } = run('inspect')
const edit = { ...versions[0], before: 'q || 1', after: 'q ?? 1' }
const add = { path: 'test.ts', create: true, before: '', after: 'assert.equal(n, 0)' }
test('all adapters describe the same ten tools', () => {
  assert.equal(tools.length, 10)
  assert.deepEqual(tools, require('../skills/askslice/references/tools.json'))
  assert.deepEqual(openapi('https://your-server.example'), require('../docs/openapi.json'))
  assert.deepEqual(rpc({ jsonrpc: '2.0', id: 1, method: 'tools/list' }).result.tools, tools)
})
test('tool schemas reject unsupported fields, invalid types and limits', () => {
  for (const args of [
    { ranges: [{ path: 'not-a-file', from: -1 }] },
    { ranges: [], root: 'ignored' },
    { ranges: new Array(9) },
  ])
    assert.throws(() => run('read', args))
  assert.throws(() => run('apply', { approved: 'true', edits: [edit] }))
  assert.throws(() => run('apply', { approved: false, edits: [edit] }))
  assert.throws(() => run('delete'))
  assert.throws(() => run('find', { terms: ['a'.repeat(101)] }))
})
test('a new file and a replacement are reversible without touching inputs', () => {
  const out = run('apply', { edits: [edit, add], approved: true })
  assert.equal(out.written, false)
  assert.equal(out.files.length, 3)
  assert.equal(out.files[0].text, 'const n = q ?? 1;\n')
  assert.equal(files[0].text, 'const n = q || 1;\n')
  const restored = run('undo', { files: out.files, undo: out.undo, approved: true })
  assert.deepEqual(restored.files, files)
  out.files[0].text += 'new work'
  assert.throws(() => run('undo', { files: out.files, undo: out.undo, approved: true }), /stale/)
})
test('a single stale or duplicate edit blocks the whole batch', () => {
  for (const extra of [
    { ...versions[1], version: 'outdated', before: '零', after: '一' },
    edit,
    { ...add, path: '../a' },
  ]) {
    const r = run('apply', { edits: [edit, extra], approved: true })
    assert.equal(r.ok, false)
    assert.equal(r.files, undefined)
    assert.equal(r.written, false)
  }
  const current = structuredClone(files)
  current[0].text += '// manual edit'
  assert.equal(run('review', { files: current, edits: [edit] }).review[0].reason, 'stale')
  assert.equal(
    run('review', { edits: [{ ...edit, version: '' }] }).review[0].reason,
    'missing_version'
  )
})
test('literal replacement syntax and empty replacements are preserved', () => {
  for (const after of ['', '$& $1 $$', '0']) {
    const result = run('apply', { edits: [{ ...edit, after }], approved: true })
    assert.equal(result.files[0].text, 'const n = ' + after + ';\n')
  }
})
test('handoffs omit source and never certify old test claims', () => {
  const { checkpoint } = run('handoff', {
    goal: '修复',
    next: '运行回归测试',
    checks: ['3 passed'],
  })
  assert.ok(!JSON.stringify(checkpoint).includes('const n ='))
  assert.equal(run('resume', { checkpoint }).verification, 'reported_only')
  assert.equal(
    run('resume', { checkpoint: { ...checkpoint, checks: [] } }).verification,
    'unverified'
  )
  const next = run('resume', {
    checkpoint,
    files: [
      { path: 'lib/a.ts', text: 'new' },
      { path: 'test.ts', text: 'test' },
    ],
  })
  assert.deepEqual(next.changed, ['lib/a.ts'])
  assert.deepEqual(next.added, ['test.ts'])
  assert.deepEqual(next.missing, ['中文.txt'])
  assert.equal(next.verification, 'stale')
  assert.throws(() =>
    run('resume', { checkpoint: { ...checkpoint, versions: [versions[0], versions[0]] } })
  )
})
test('Unicode ZIP roundtrip and corrupt archive handling', () => {
  const { zipBase64 } = run('export')
  assert.deepEqual(call('askslice_import', { zipBase64 }).files, files)
  const bytes = Buffer.from(zipBase64, 'base64')
  bytes[40] ^= 1
  assert.throws(() => call('askslice_import', { zipBase64: bytes.toString('base64') }))
  assert.throws(() => call('askslice_import', { zipBase64: 'bad' }))
})
test('stdio negotiates versions and isolates malformed tools', () => {
  const rpcCall = (method, params) => rpc({ jsonrpc: '2.0', id: 0, method, params })
  assert.equal(
    rpcCall('initialize', { protocolVersion: '2024-11-05' }).result.protocolVersion,
    '2024-11-05'
  )
  assert.equal(rpcCall('tools/call', { name: 'arbitrary' }).error.code, -32602)
  assert.equal(rpcCall('tools/call', { name: 'askslice_read', arguments: {} }).result.isError, true)
  assert.equal(rpc({ jsonrpc: '2.0', method: 'notifications/initialized' }), null)
})
test('local runner reads only explicit selections and refuses unrelated paths', () => {
  const good = selected(['package.json'])
  assert.equal(good.files[0].path, 'package.json')
  assert.equal(JSON.parse(good.files[0].text).name, 'askslice')
  assert.throws(() => selected(['../not-selected']))
})
test('check, apply and undo normalize pasted Windows line endings consistently', () => {
  const files = [{ path: 'name.js', text: 'one\r\ntwo\r\n' }]
  const edits = [
    { ...run('inspect', { files }).versions[0], before: 'one\r\ntwo', after: 'one\r\nthree' },
  ]
  const review = run('review', { files, edits }).review[0]
  assert.equal(review.ok, true)
  const applied = run('apply', { files, edits, approved: true })
  assert.equal(applied.files[0].text, 'one\nthree\n')
  assert.equal(applied.versions[0].version, review.resultVersion)
  const restored = run('undo', { files: applied.files, undo: applied.undo, approved: true })
  assert.equal(restored.files[0].text, 'one\ntwo\n')
})
