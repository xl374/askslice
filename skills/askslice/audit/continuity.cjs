'use strict'
const { makeHandoff } = require('../scripts/relay.cjs')

// Only use exact shared paths in this record. No disk search, model call or fuzzy matching.
function relatedFailures(record, active, open) {
  const rules = new Map(record.requirements.map((r) => [r.id, r]))
  const reminders = []
  const seen = new Set()
  for (const row of open) {
    const rule = active.get(row.id)
    const paths = rule.watch ?? [rule.path, rule.other].filter(Boolean)
    if (!paths.length) continue
    const match = record.reports.findLast(
      (e) =>
        e.outcome === 'fail' &&
        (e.id !== row.id || row.status === 'stale' || row.outcome !== 'fail') &&
        !seen.has(e.detail) &&
        rules.get(e.id).watch.some((p) => paths.includes(p))
    )
    if (match) {
      reminders.push({ id: row.id, from: match.id, source: match.source, detail: match.detail })
      seen.add(match.detail)
      if (reminders.length === 3) break
    }
  }
  return reminders
}
const actions = {
  changed: ['Review the protected file before proceeding.', '先检查保护文件的改动。'],
  scope_changed: ['Compare using the original input source.', '用原来的材料来源重新比对。'],
  missing: ['Supply the missing files and recheck.', '补齐缺少的文件后重新核对。'],
  stale: ['Repeat the check with current files.', '文件已变，请用当前文件重测。'],
  mismatch: ['Review the unmet file condition.', '检查没有满足的文件条件。'],
  baseline: ['Compare the file again after editing.', '改动后再与原文件比对。'],
  reported_fail: ['Investigate the reported failure.', '排查报告中的失败。'],
  reported: ['Check the original evidence.', '核实原始证据。'],
  blocked: ['Resolve the blocker before continuing.', '先解决阻塞原因。'],
  pending: ['Check the outstanding requirement.', '核对这条未完成的要求。'],
  conflict: ['Reconcile conflicting reports.', '核实互相矛盾的报告。'],
}

function resumeWork({ record, rows, language }, active, drift) {
  const paused = record.progress
  const open = rows.filter((r) => r.status !== 'matched')
  const priority = (r) =>
    r.status === 'changed'
      ? 0
      : r.id === paused?.id
        ? 1
        : r.conflict || ['stale', 'reported_fail', 'mismatch'].includes(r.status)
          ? 2
          : 3
  open.sort((a, b) => priority(a) - priority(b))
  const reminders = relatedFailures(record, new Map(active.map((r) => [r.id, r])), open)
  if (!open.length) return { resume: null, reminders }
  const row = open[0]
  // A saved next action must never overrule a newly detected problem.
  const useSaved =
    paused?.id === row.id && !drift && !row.conflict && ['pending', 'reported'].includes(row.status)
  const reason = useSaved
    ? 'progress'
    : row.conflict
      ? 'conflict'
      : row.id === paused?.id && drift
        ? drift
        : row.status
  const next = useSaved ? paused.next : actions[reason][language === 'zh' ? 1 : 0]
  return { resume: { id: row.id, reason, next }, reminders }
}

function compact({ language, origin, record, rows, next, matched, resume, reminders }, labels) {
  const zh = language === 'zh'
  const pending = rows.filter((r) => r.status !== 'matched')
  const rank = (r) =>
    r.id === resume?.id
      ? 0
      : r.status === 'changed' || r.conflict
        ? 1
        : ['stale', 'reported_fail', 'mismatch'].includes(r.status)
          ? 2
          : 3
  const shown = pending.sort((a, b) => rank(a) - rank(b)).slice(0, 5)
  const open = shown.map(
    (r) =>
      r.id +
      ' · ' +
      r.title +
      ' [' +
      labels[r.status] +
      ']' +
      (r.conflict ? (zh ? ' 报告冲突' : ' conflicting reports') : '')
  )
  const omitted = pending.length - shown.length
  if (omitted)
    open.push(
      zh
        ? '另有 ' + omitted + ' 项待核对，请查看完整记录。'
        : omitted + ' more open. Review the full record.'
    )
  const goal = zh
    ? '按当前要求继续验收。外部报告未经独立验证。'
    : 'Continue the current review. External reports remain unverified.'
  const fallback = rows.length
    ? zh
      ? '请核实是否覆盖全部要求。'
      : 'Confirm that the checks cover all requirements.'
    : zh
      ? '没有有效要求，请确认范围。'
      : 'No active requirements. Confirm scope.'
  const protectedRows = rows.filter((r) => r.kind === 'unchanged' && r.status === 'matched')
  const requirements = protectedRows.slice(0, 3).map((r) => r.id + ' · ' + r.title)
  if (protectedRows.length > 3)
    requirements.push(
      zh
        ? '还有受保护文件，请先核对原记录。'
        : 'Check the full record for additional protected files.'
    )
  const revised = new Set((record.history ?? []).map((item) => item.replacedBy))
  const current = rows.filter(
    (r) => revised.has(r.id) && r.status === 'matched' && r.kind !== 'unchanged'
  )
  for (const r of current.slice(-3)) requirements.push(r.id + ' · ' + r.title)
  if (current.length > 3)
    requirements.push(zh ? '其他变更请见原记录。' : 'See the record for other changes.')
  const changes =
    record.progress && resume?.reason === 'progress'
      ? [
          (zh ? '上次记录 ' : 'Previously reported ') +
            record.progress.id +
            ' · ' +
            record.progress.done,
        ]
      : []
  const avoid = record.lessons.slice(-3)
  const checks = reminders
    .slice(0, 2)
    .map((h) => (zh ? '历史失败报告 ' : 'Prior reported failure ') + h.source + ' · ' + h.detail)
  const { note, redacted } = makeHandoff(
    {
      language,
      goal,
      requirements,
      changes,
      open,
      avoid,
      checks,
      next: resume ? resume.id + ' · ' + resume.next : fallback,
    },
    []
  )
  return { language, origin, matched, openCount: next.length, omitted, redacted, note }
}
module.exports = { resumeWork, compact }
