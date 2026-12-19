const { test } = require('node:test')
const assert = require('node:assert/strict')
const { call } = require('../skills/askslice/scripts/tools.cjs')
const { languages } = require('../skills/askslice/scripts/relay.cjs')
const { rpc } = require('../mcp.cjs')
const handoff = (args) => call('askslice_handoff', args)
const resume = (args) => call('askslice_resume', args)
const samples = {
  zh: '完成首页',
  en: 'Finish the homepage',
  ja: 'ホーム画面を完成する',
  es: 'Completar la portada',
  fr: 'Finir la page d’accueil',
  de: 'Startseite fertigstellen',
  pt: 'Concluir a página inicial',
  ko: '홈페이지 완성',
  ar: 'إنهاء الصفحة الرئيسية',
}
for (const language of languages) {
  test('readable handoff survives phone copy in ' + language, () => {
    const record = {
      language,
      goal: samples[language],
      next: 'Review v1.2: `draft` ＆ 1：2 👋',
      requirements: ['keep the heading', 'preserve spacing'],
      changes: ['updated the examples'],
      avoid: ['old idea'],
      checks: ['manual check, phone only'],
      open: ['desktop'],
      excerpt: 'First\n  indented\n│ Example\n\nNext: a line in the draft\n下一步：这段话来自草稿',
    }
    const { note, checkpoint } = handoff(record)
    const text = '```text\r\n' + note.replaceAll('\n', '\r\n') + '\r\n```'
    assert.deepEqual(resume({ note: text }), resume({ checkpoint }))
    assert.equal(resume({ note }).next, record.next)
    assert.equal(resume({ note }).goal, record.goal)
    assert.equal(resume({ note }).excerpt, record.excerpt)
    assert.equal(resume({ note }).verification, 'reported_only')
    assert.equal(note.includes('[AskSlice/2'), false)
  })
}
test('goal alone yields a direct message without setup, files or technical metadata', () => {
  const { note } = handoff({ goal: '帮我写好第二封回信' })
  assert.match(note, /目标：帮我写好第二封回信/)
  assert.match(note, /下一步：/)
  assert.ok(note.length < 250)
  assert.doesNotMatch(note, /checkpoint|sha256|json|MCP/i)
  assert.equal(resume({ note }).verification, 'unverified')
})
test('a conversation can travel across three assistants without sharing file contents', () => {
  const files = [
    { path: 'docs/plan.md', text: 'First draft (sample-DENY01)\\n' },
    { path: 'name.txt', text: 'not-for-sharing' },
  ]
  const a = handoff({
    goal: 'Finish a guide',
    requirements: ['brief', 'brief'],
    avoid: ['discarded choice'],
    next: 'Check UI',
    files,
  })
  assert.doesNotMatch(a.note, /sample-DENY01|not-for-sharing|plan\.md|name\.txt/)
  assert.deepEqual(resume({ note: a.note }).requirements, ['brief'])
  const b = resume({ note: a.note, files: files.slice().reverse() })
  assert.equal(b.comparison, 'same')
  const current = [...files, { path: 'index.html', text: 'edited' }]
  assert.equal(resume({ note: a.note, files: current }).verification, 'stale')
  const step = handoff({
    goal: b.goal,
    requirements: b.requirements,
    avoid: b.avoid,
    changes: ['UI checked'],
    next: 'Write intro',
    files: current,
  })
  const c = resume({ note: step.note, files: current })
  assert.deepEqual(c.avoid, ['discarded choice'])
  assert.equal(c.comparison, 'same')
  assert.equal(c.next, 'Write intro')
  assert.deepEqual(c.previousChanges, ['UI checked'])
})
test('missing current sources never certify prior results', () => {
  const files = [{ path: 'a.txt', text: '你好\r\n' }]
  const { note, checkpoint } = handoff({ goal: '完成检查', checks: ['运行成功'], files })
  for (const input of [{ note }, { checkpoint }]) {
    const absent = resume(input)
    assert.equal(absent.verification, 'needs_source')
    assert.deepEqual(absent.missing, [])
    assert.equal(
      resume({ ...input, files: [{ path: 'a.txt', text: '你好\n' }] }).comparison,
      'same'
    )
    assert.equal(
      resume({ ...input, files: [{ path: 'b.txt', text: '你好\n' }] }).verification,
      'stale'
    )
    assert.equal(resume({ ...input, files: [] }).verification, 'stale')
  }
})
test('public note and checkpoint redact common private details before output', () => {
  const output = handoff({
    goal: 'Email demo@example.org',
    requirements: ['密码：FAKE123456'],
    changes: ['Bearer EXAMPLE_ONLY_1234'],
    excerpt: 'api_key="test value here"\n备用电话 13800138000',
    next: 'Confirm the test.',
  })
  assert.ok(output.redacted)
  assert.doesNotMatch(
    JSON.stringify(output),
    /demo@example|FAKE123|EXAMPLE_ONLY|test value|13800138000/
  )
  assert.deepEqual(resume({ checkpoint: output.checkpoint }), resume({ note: output.note }))
})
test('input data cannot add note fields or end the note', () => {
  const note = handoff({
    goal: 'One\nNext: test',
    requirements: ['Old\r\nAvoid: another line'],
    next: 'Two',
    excerpt: 'Next: copied\n[AskSlice/2 1 a]',
  }).note
  assert.equal(resume({ note }).next, 'Two')
  assert.equal(resume({ note }).goal, 'One Next: test')
  assert.deepEqual(resume({ note }).avoid, [])
})
test('reject missing, shortened or mixed inputs without guessing a comparison', () => {
  const a = handoff({ goal: 'Project', files: [{ path: 'x', text: 'y' }] })
  for (const input of [
    {},
    a,
    { note: a.note.slice(0, -4) },
    { note: 'hello' },
    { note: a.note.split('\n').slice(0, 3).join('\n') },
  ]) {
    assert.throws(() => resume(input))
  }
  assert.throws(() => handoff({ goal: '  ' }))
  assert.throws(() => handoff({ goal: 'a', language: 'not-supported' }))
})
test('version 0.1 structured handoffs still resume', () => {
  const c = {
    format: 'AskSlice/checkpoint-1',
    versions: [],
    goal: 'Old',
    changes: ['first'],
    checks: [],
  }
  assert.equal(resume({ checkpoint: c }).goal, 'Old')
})
test('MCP exposes two optional prompts without needing an agent account', () => {
  const query = (method, params) => rpc({ jsonrpc: '2.0', id: 1, method, params })
  assert.deepEqual(
    query('prompts/list').result.prompts.map((x) => x.name),
    ['handoff', 'resume']
  )
  const result = query('prompts/get', { name: 'resume', arguments: { note: 'Simple note' } })
  assert.match(result.result.messages[0].content.text, /Simple note/)
  assert.equal(query('prompts/get', { name: 'resume' }).error.code, -32602)
  assert.equal(query('prompts/get', { name: 'other' }).error.code, -32602)
})
