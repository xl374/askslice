'use strict'
// Run a synthetic change of plan through the same tool used by the standalone skill.
const { audit } = require('../skills/askslice/audit/audit.cjs')
const { call } = require('../skills/askslice/scripts/tools.cjs')
const { start, update } = structuredClone(
  require('../skills/askslice/references/resume-example.json')
)
const zh = process.argv.includes('--zh')
if (!zh) {
  start.language = update.language = 'en'
  start.requirements[0].title = 'Show the version on the homepage'
  start.requirements[1].title = 'Check the download button on a phone'
  update.changes[0].reason = 'The user now wants only the project name'
  update.changes[0].replaceWith.title = 'Leave the version off the homepage'
  update.progress.done = 'Checked desktop layout'
  update.progress.next = 'Tap Download on a phone and check the file.'
}
const first = audit(start)
const revised = audit({ ...update, record: first.record })
const brief = audit({
  record: revised.record,
  language: update.language,
  view: 'brief',
  files: update.files,
})
const incoming = call('askslice_resume', { note: brief.note })
console.log(zh ? '原要求 · ' : 'Original · ', first.rows[0].title)
console.log(revised.summary)
console.log(zh ? '\n交给下一个助手\n' : '\nFor the next assistant\n')
console.log(brief.note)
console.log(zh ? '\n接手后读到的下一步 · ' : '\nRestored next step · ', incoming.next)
