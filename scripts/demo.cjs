// A deterministic transcript of real plugin calls. The proposed edit is a fixture.
const assert = require('node:assert/strict')
const { call } = require('../skills/askslice/scripts/tools.cjs')
const sample = require('../skills/askslice/references/example.json')
const plain = call('askslice_handoff', {
  goal: 'Write one résumé bullet for a product internship.',
  requirements: ['Under 25 words. Do not invent numbers.'],
  changes: ['Confirmed I interviewed students, organized feedback and followed up on a redesign.'],
  avoid: ['Do not imply that I led the project.'],
  next: 'Give me one sentence I can paste into my résumé.',
})
console.log(plain.note)
assert.equal(call('askslice_resume', { note: plain.note }).next, plain.checkpoint.next)
console.log('\nCode example\n')
const { files } = sample.arguments
const inspect = call(sample.name, sample.arguments)
const checkpoint = call('askslice_handoff', {
  files,
  goal: 'Keep zero quantity',
  checks: ['Previous test run reported passing'],
}).checkpoint
const edits = [{ ...inspect.versions[0], before: 'quantity || 1', after: 'quantity ?? 1' }]
const review = call('askslice_review', { files, edits })
assert.equal(review.ok, true)
console.log('1. Reviewed', review.review[0].path, 'line', review.review[0].from)
const copy = call('askslice_apply', { files, edits, approved: true })
assert.equal(copy.files[0].text.includes('quantity ?? 1'), true)
console.log('2. Updated copy:', copy.files[0].text.trim())
const resume = call('askslice_resume', { files: copy.files, checkpoint })
assert.equal(resume.verification, 'stale')
console.log('3. Previous checks:', resume.verification, 'Changed:', resume.changed.join(', '))
const second = call('askslice_review', { files: copy.files, edits })
assert.equal(second.ok, false)
console.log('4. Old proposal rejected:', second.review[0].reason)
const { zipBase64 } = call('askslice_export', { files: copy.files })
const reopened = call('askslice_import', { zipBase64 })
assert.deepEqual(reopened.files, copy.files)
const restored = call('askslice_undo', { files: reopened.files, undo: copy.undo, approved: true })
assert.deepEqual(restored.files, files)
console.log('5. ZIP reopened and original restored.')
