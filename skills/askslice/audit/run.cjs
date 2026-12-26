#!/usr/bin/env node
'use strict'
const { audit } = require('./audit.cjs')
const { selected } = require('../scripts/ask.cjs')
const { readFileSync } = require('node:fs')
function run(args, input) {
  if (input?.view === 'compare' && args.some((s) => ['--strict', '--resume', '--brief'].includes(s)))
    throw Error('Use compare without strict, resume or brief')
  const strict = args[0] === '--strict'
  if (strict) args = args.slice(1)
  const brief = args[0] === '--brief'
  if (brief) args = args.slice(1)
  const resume = args[0] === '--resume'
  if (resume) {
    args = args.slice(1)
    if (
      !input?.record ||
      ['files', 'reports', 'requirements', 'lessons', 'progress', 'changes', 'view'].some((k) =>
        Object.hasOwn(input, k)
      )
    )
      throw Error('Expected a previous audit result')
    input = { record: input.record, language: input.language ?? 'en' }
  }
  if (brief) input = { ...input, view: 'brief' }
  if (strict && input?.view === 'brief') throw Error('Use a full result for strict checks')
  if (args.length && (args[0] !== '--files' || args.length < 2))
    throw Error('Expected [--strict | --brief] [--resume] [--files file ...]')
  const local = args.length ? { ...selected(args.slice(1)), origin: 'local' } : undefined
  if (strict && !local) throw Error('--strict requires --files with local text')
  const result = audit(input, local)
  return { result, code: strict && (!result.rows.length || result.next.length) ? 1 : 0 }
}
if (require.main === module) {
  try {
    if (process.argv.length === 3 && process.argv[2] === '--schema')
      console.log(JSON.stringify(require('./tool.cjs').inputSchema, null, 2))
    else {
      const text = readFileSync(0, 'utf8')
      if (text.length > 6e6) throw Error('Request too large')
      const { result, code } = run(process.argv.slice(2), JSON.parse(text))
      console.log(JSON.stringify(result, null, 2))
      process.exitCode = code
    }
  } catch (e) {
    console.error(e instanceof SyntaxError ? 'Invalid JSON' : e.message)
    process.exitCode = 2
  }
}
module.exports = { run }
