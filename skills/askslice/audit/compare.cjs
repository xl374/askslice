'use strict'

// Deliberately pure. MCP inputs can select text, never a directory or a test command.
const { validPath, validate } = require('../scripts/core.cjs')
const isTest = (name) => /\.(test|spec)\.[cm]?js$/.test(name)
function compare(before, files, allow, language = 'en') {
  if (!['en', 'zh'].includes(language)) throw Error('Use en or zh')
  function index(items) {
    validate(items)
    if (!items.length) throw Error('Both snapshots must contain selected files')
    return new Map(
      items.map((f) => {
        if (
          Object.keys(f).some((k) => !['path', 'text'].includes(k)) ||
          /[\ud800-\udfff]/u.test(f.text) ||
          /[\u0080-\u009f\u2028-\u202e\u2066-\u2069]/u.test(f.path)
        )
          throw Error('Invalid snapshot')
        return [f.path, f.text]
      })
    )
  }
  const old = index(before)
  const current = index(files)
  const paths = [...new Set([...old.keys(), ...current.keys()])].sort()
  if (
    !Array.isArray(allow) ||
    allow.length > 300 ||
    new Set(allow).size !== allow.length ||
    !allow.every((p) => validPath(p) && paths.includes(p))
  )
    throw Error('Supply allow as unique exact paths in the snapshots')
  const changes = paths
    .filter((p) => old.get(p) !== current.get(p))
    .map((path) => ({
      path,
      kind: !old.has(path) ? 'added' : !current.has(path) ? 'deleted' : 'modified',
    }))
  const outside = changes.map((c) => c.path).filter((p) => !allow.includes(p))
  const tests = changes.filter((c) => isTest(c.path))
  const zh = language === 'zh'
  const summary = [
    zh ? '仅比较所选文件，未运行测试。' : 'Selected files only. No tests run.',
    (zh ? '变动文件数 ' : 'Changed files ') + changes.length,
    (zh ? '超出允许范围 ' : 'Outside allowed paths ') + JSON.stringify(outside),
    (zh ? '测试文件变动 ' : 'Test file changes ') + JSON.stringify(tests.map((t) => t.path)),
  ].join('\n')
  return { changes, outside, tests, summary }
}

module.exports = { compare, isTest }
