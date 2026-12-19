const test = require('node:test')
const assert = require('node:assert/strict')
const { findClients, choose, install } = require('../setup.cjs')
const { starter } = require('../prompts.cjs')
const { call } = require('../skills/askslice/scripts/tools.cjs')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const text = (name) => fs.readFileSync(path.join(root, name), 'utf8')
const json = (name) => JSON.parse(text(name))

test('the same archive names and versions all four clients consistently', () => {
  const pkg = json('package.json')
  for (const name of [
    'gemini-extension.json',
    'qwen-extension.json',
    'manifest.json',
    '.codex-plugin/plugin.json',
    '.claude-plugin/plugin.json',
  ]) {
    const info = json(name)
    assert.equal(info.name, pkg.name)
    assert.equal(info.version, pkg.version)
  }
  assert.equal(json('.agents/plugins/marketplace.json').plugins[0].source.path, './')
  assert.equal(json('.claude-plugin/marketplace.json').plugins[0].source, './')
  assert.deepEqual(json('gemini-extension.json').mcpServers, json('qwen-extension.json').mcpServers)
  assert.equal(text('SKILL.md').match(/^  version: "([^"]+)"$/m)?.[1], pkg.version)
  assert.equal(json('docs/openapi.json').info.version, pkg.version)
  assert.equal(
    text('SKILL.md').replaceAll('](skills/askslice/', ']('),
    text('skills/askslice/SKILL.md')
  )
})
test('published examples are the actual plugin output and chat prompts', () => {
  const cases = {
    zh: {
      goal: '写一条投递产品实习岗位的简历经历。',
      requirements: ['不超过 50 字。没有数据就不要编数字。'],
      changes: ['确认我做过学生访谈、整理过反馈、跟进过改版。'],
      avoid: ['不要写成我独立负责整个项目。'],
      next: '给出一句能直接放进简历的表述。',
    },
    en: {
      goal: 'Write one résumé bullet for a product internship.',
      requirements: ['Under 25 words. Do not invent numbers.'],
      changes: [
        'Confirmed I interviewed students, organized feedback and followed up on a redesign.',
      ],
      avoid: ['Do not imply that I led the project.'],
      next: 'Give me one sentence I can paste into my résumé.',
    },
  }
  for (const [lang, args] of Object.entries(cases)) {
    const doc = text(lang === 'zh' ? 'README.zh-CN.md' : 'README.md')
    const blocks = [...doc.matchAll(/```text\n([\s\S]+?)\n```/g)].map((m) => m[1])
    assert.equal(blocks[0], starter[lang])
    const { note } = call('askslice_handoff', args)
    assert.equal(blocks[1], note)
    assert.equal(call('askslice_resume', { note: blocks[1] }).next, args.next)
  }
})
test('installation requires a valid selection, does not run unrelated commands', () => {
  const list = ['One', 'Two', 'Three']
  assert.deepEqual(choose('', list), [])
  assert.deepEqual(choose('A', list), list)
  assert.deepEqual(choose('1，3,1', list), ['One', 'Three'])
  assert.throws(() => choose('0,5', list))
  assert.throws(() => choose('typo', list))
  assert.deepEqual(findClients(''), [])
  assert.deepEqual(findClients('.'), [])
})
test('installer launches commands in sequence without overriding trust prompts', () => {
  const fake = { binary: '/fake/path', commands: [['first'], ['second']] }
  const ran = []
  const invoke = (file, args, options) => {
    assert.equal(file, fake.binary)
    assert.equal(options.cwd, root)
    assert.equal(options.shell, false)
    assert.equal(options.stdio, 'inherit')
    ran.push(args)
    return { status: 0 }
  }
  assert.ok(install(fake, invoke))
  assert.deepEqual(ran, fake.commands)
  let count = 0
  assert.equal(
    install(fake, () => {
      count++
      return { status: 1 }
    }),
    false
  )
  assert.equal(count, 1)
})
test('local Markdown links and skill scripts resolve in the package', () => {
  for (const name of [
    'README.md',
    'README.zh-CN.md',
    'docs/INSTALL.md',
    'docs/TOOLS.md',
    'SKILL.md',
    'skills/askslice/SKILL.md',
  ]) {
    for (const m of text(name).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (m[1].startsWith('https://') || m[1].startsWith('#')) continue
      const file = path.resolve(root, path.dirname(name), m[1].split('#')[0])
      assert.ok(file.startsWith(root + path.sep) && fs.existsSync(file), name + ' link ' + m[1])
    }
  }
})
