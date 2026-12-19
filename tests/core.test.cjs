const test = require('node:test')
const assert = require('node:assert/strict')
const S = require('../skills/askslice/scripts/core.cjs')
const f = (path, text, enabled = true) => ({ path, text, enabled })
const patch = (before, after) => ({ path: 'src/main.ts', before, after })
const source = [
  f('src/main.ts', '\nconst n = x || 1;\n'),
  f('lib/readme.md', 'private text', false),
]
test('accept Unicode, reject unsafe paths, common private files and binary content', () => {
  assert.ok(S.validPath('应用/注文.ts'))
  for (const path of [
    '',
    'a/.env',
    'a/../../x',
    '/a',
    'x\\a',
    'id_rsa',
    'a.key',
    'a/node_modules/b',
    'a//b',
    'file.png',
    'NUL',
  ])
    assert.equal(S.validPath(path), false, path)
  assert.throws(() => S.validate([f('main.py', '\x00')]))
  assert.throws(() => S.validate([f('a.js', '1'), f('A.js', '2')]))
  assert.throws(() => S.validate([f('a.py', 'a'.repeat(S.MAX_FILE + 1))]))
})
test('prioritize a JS stack frame even when far from the top', () => {
  const text = Array.from({ length: 410 }, (_, n) => 'line ' + (n + 1)).join('\n')
  const ctx = S.context(
    [f('index.js', 'x'), f('src/App.ts', text)],
    'at save (/home/app/App.ts:328:10)'
  )
  assert.equal(ctx.results[0].from, 310)
  assert.ok(ctx.results[0].text.includes('line 328'))
})
test('Python line reference and literal search on untrusted characters', () => {
  const ctx = S.context([f('file.py', '\n'.repeat(200) + 'ok')], 'File "file.py", line 201')
  assert.equal(ctx.results[0].from, 183)
  assert.equal(S.tools([f('x.txt', '[a-z]+')], { find: ['[a-z]+'] }).results[0].hits.length, 1)
})
test('read and find results stay bounded, report missing and invalid ranges', () => {
  const result = S.tools(
    source,
    { read: [{ path: 'missing' }, { path: source[0].path, from: 30 }, { path: source[0].path }] },
    6
  )
  assert.ok(result.results[0].error)
  assert.equal(result.results[1].error, 'range')
  assert.equal(result.results[2].text.length, 6)
  assert.ok(result.limitReached)
  assert.ok(result.results[2].truncated)
})
test('ambiguous, missing, excluded and unchanged originals are blocked', () => {
  assert.equal(S.prepare([f('src/main.ts', 'aaa')], patch('aa', 'b')).error, 'ambiguous')
  assert.equal(S.prepare(source, patch('not here', 'y')).error, 'mismatch')
  assert.equal(S.prepare(source, patch('x', 'x')).error, 'same')
  assert.equal(S.prepare(source, { ...patch('x', 'y'), path: source[1].path }).error, 'excluded')
})
test('duplicate index files are located by complete paths in Windows and Unix traces', () => {
  const list = [
    f('web/index.ts', '\n'.repeat(230) + 'web'),
    f('api/index.ts', '\n'.repeat(230) + 'api'),
  ]
  for (const error of [
    'at fn (/home/someone/api/index.ts:231:10)',
    'C:\\workspace\\api\\index.ts:231',
  ]) {
    const result = S.context(list, error)
    assert.equal(result.results[0].path, 'api/index.ts')
    assert.equal(result.results[0].from, 213)
    assert.ok(result.results[0].text.endsWith('api'))
  }
  assert.equal(S.context(list, 'index.ts:231').results[0].from, 1)
})
test('path validation rejects file and directory collisions and reserved Windows names', () => {
  const list = [f('abc', 'x'), f('ABC/index.md', 'x')]
  assert.throws(() => S.validate(list))
  assert.throws(() => S.validate(list.reverse()))
  assert.equal(S.validPath('lib/nul.txt'), false)
  assert.equal(S.validPath('contribute.txt'), true)
})
test('bounded excerpts never split a surrogate pair', () => {
  const result = S.tools([f('emoji.md', 'hi😀')], { read: [{ path: 'emoji.md' }] }, 3).results[0]
  assert.equal(result.text, 'hi')
  assert.equal(result.truncated, true)
})
