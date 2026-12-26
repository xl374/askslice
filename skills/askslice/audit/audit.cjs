'use strict'
const { resumeWork, compact } = require('./continuity.cjs')
const { createHash } = require('node:crypto')
const { validPath, validate } = require('../scripts/core.cjs')
const format = 'AskSlice/audit/1'
const sources = ['assistant', 'user', 'ci', 'browser', 'terminal']
const outcomes = ['pass', 'fail', 'blocked']
const kinds = ['manual', 'unchanged', 'same', 'contains', 'excludes', 'jsonString']
const digest = (text) => createHash('sha256').update(text).digest('hex')
const own = (obj, key) => Object.hasOwn(obj, key)
function expect(ok, message) {
  if (!ok) throw Error(message)
}
function object(obj, fields) {
  expect(
    obj &&
      typeof obj === 'object' &&
      !Array.isArray(obj) &&
      Object.keys(obj).every((k) => fields.includes(k)),
    'Expected an object with only: ' + fields.join(', ')
  )
}
function list(items, max = 100) {
  expect(
    Array.isArray(items) && items.length <= max,
    'Expected an array of at most ' + max + ' items'
  )
  return items
}
function line(s, limit = 240) {
  expect(
    typeof s === 'string' &&
      s.trim() &&
      s.length <= limit &&
      !/[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/u.test(s),
    'Expected short, single-line text'
  )
  return s
}
function path(s) {
  expect(validPath(s), 'Expected a safe relative file name')
  return line(s)
}
function unique(items) {
  expect(new Set(items).size === items.length, 'Duplicate identifiers or paths')
}
function rule(r) {
  const fields = {
    manual: ['watch'],
    unchanged: ['path'],
    same: ['path', 'other'],
    contains: ['path', 'value'],
    excludes: ['path', 'value'],
    jsonString: ['path', 'keys', 'value'],
  }
  const kind = r?.kind === undefined ? 'manual' : r.kind
  expect(kinds.includes(kind), 'Unknown check type')
  object(r, ['id', 'title', 'kind', ...fields[kind]])
  expect(typeof r.id === 'string' && /^[a-zA-Z0-9_-]{1,32}$/.test(r.id), 'Invalid requirement ID')
  const item = { id: r.id, title: line(r.title), kind }
  if (kind === 'manual') {
    item.watch = list(r.watch === undefined ? [] : r.watch, 12).map(path)
    unique(item.watch.map((p) => p.toLowerCase()))
  } else item.path = path(r.path)
  if (kind === 'same') {
    item.other = path(r.other)
    expect(item.other.toLowerCase() !== item.path.toLowerCase(), 'Choose two different files')
  }
  if (fields[kind].includes('value')) item.value = line(r.value, 512)
  if (kind === 'jsonString') {
    item.keys = list(r.keys, 12).map((k) => line(k, 100))
    expect(item.keys.length, 'Provide JSON keys')
  }
  return item
}
function matches(r, text, files) {
  switch (r.kind) {
    case 'contains':
      return text.includes(r.value)
    case 'excludes':
      return !text.includes(r.value)
    case 'same':
      return text === files.get(r.other)
    case 'jsonString': {
      let v
      try {
        v = JSON.parse(text)
      } catch {
        return false
      }
      for (const key of r.keys) {
        if (!v || typeof v !== 'object' || !own(v, key)) return false
        v = v[key]
      }
      return v === r.value
    }
    default:
      throw Error('Unknown file check')
  }
}
function stamp(s) {
  expect(typeof s === 'string' && /^[a-f0-9]{64}$/.test(s), 'Invalid file fingerprint')
  return s
}
function originOf(value) {
  expect(['inline', 'bundle', 'local', 'none'].includes(value), 'Unknown input origin')
  return value
}
function reportFor(r, input, previous, files, origin) {
  object(
    input,
    previous
      ? ['id', 'source', 'outcome', 'detail', 'hashes', 'origin']
      : ['id', 'source', 'outcome', 'detail']
  )
  expect(
    r?.kind === 'manual' && sources.includes(input.source) && outcomes.includes(input.outcome),
    'Reports need a manual requirement ID, source and outcome'
  )
  const hashes = previous
    ? list(input.hashes, 12).map(stamp)
    : r.watch.map((p) => {
        expect(files.has(p), 'Supply all watched files when adding a report')
        return digest(files.get(p))
      })
  expect(hashes.length === r.watch.length, 'Incomplete report fingerprints')
  return {
    id: r.id,
    source: input.source,
    outcome: input.outcome,
    detail: line(input.detail, 400),
    hashes,
    origin: previous ? originOf(input.origin) : origin,
  }
}
function evaluate(r, files, baselines, history, origin) {
  const row = { id: r.id, title: r.title, kind: r.kind }
  if (r.kind === 'manual') {
    const latest = history.at(-1)
    if (!latest) return { ...row, status: 'pending' }
    const missing = r.watch.filter((p) => !files.has(p))
    const changed = r.watch.filter(
      (p, i) => files.has(p) && digest(files.get(p)) !== latest.hashes[i]
    )
    // A later pass must not silently bury a failure on the same tracked text.
    const contradiction =
      latest.outcome === 'blocked'
        ? undefined
        : history.findLast(
            (e) =>
              e.outcome !== 'blocked' &&
              e.outcome !== latest.outcome &&
              e.hashes.every((h, i) => latest.hashes[i] === h)
          )
    const status = changed.length
      ? 'stale'
      : missing.length
        ? 'missing'
        : { pass: 'reported', fail: 'reported_fail', blocked: 'blocked' }[latest.outcome]
    return {
      ...row,
      status,
      missing,
      changed,
      ...(contradiction
        ? {
            conflict: {
              source: contradiction.source,
              outcome: contradiction.outcome,
              detail: contradiction.detail,
            },
          }
        : {}),
      reportOrigin: latest.origin,
      source: latest.source,
      detail: latest.detail,
      outcome: latest.outcome,
    }
  }
  const paths = r.kind === 'same' ? [r.path, r.other] : [r.path]
  const missing = paths.filter((p) => !files.has(p))
  if (missing.length) return { ...row, status: 'missing', missing }
  const text = files.get(r.path)
  if (r.kind === 'unchanged') {
    const current = digest(text)
    if (!baselines.has(r.id)) {
      baselines.set(r.id, { id: r.id, hash: current, origin })
      return { ...row, status: 'baseline' }
    }
    const base = baselines.get(r.id)
    return {
      ...row,
      baselineOrigin: base.origin,
      status:
        current !== base.hash ? 'changed' : origin !== base.origin ? 'scope_changed' : 'matched',
    }
  }
  return { ...row, status: matches(r, text, files) ? 'matched' : 'mismatch' }
}

const labels = {
  zh: {
    scope_changed: '基线来源不同',
    matched: '条件符合',
    changed: '保护文件已变',
    baseline: '仅建立基线',
    mismatch: '条件不符',
    missing: '缺少文件',
    pending: '待检查',
    stale: '记录过期',
    reported: '仅报告通过',
    reported_fail: '报告失败',
    blocked: '受阻',
  },
  en: {
    scope_changed: 'Baseline source differs',
    matched: 'Match',
    changed: 'Protected file changed',
    baseline: 'Baseline only',
    mismatch: 'Mismatch',
    missing: 'Missing file',
    pending: 'Pending',
    stale: 'Stale report',
    reported: 'Reported pass only',
    reported_fail: 'Reported failure',
    blocked: 'Blocked',
  },
}
function describe(r, zh) {
  switch (r.kind) {
    case 'manual':
      return r.watch.length ? (zh ? '跟踪 ' : 'watch ') + r.watch.join(', ') : ''
    case 'unchanged':
      return r.path + (zh ? ' 与记录基线对比' : ' vs recorded baseline')
    case 'same':
      return r.path + ' = ' + r.other
    case 'contains':
      return r.path + (zh ? ' 包含 ' : ' contains ') + JSON.stringify(r.value)
    case 'excludes':
      return r.path + (zh ? ' 不含 ' : ' excludes ') + JSON.stringify(r.value)
    case 'jsonString':
      return r.path + ' ' + JSON.stringify(r.keys) + ' = ' + JSON.stringify(r.value)
  }
}
function render(result, lang, active) {
  const zh = lang === 'zh'
  const { rows, record, origin, matched } = result
  const scope = zh
    ? { inline: '传入文本', bundle: '指定文件包', local: '本地所选文本', none: '无文件' }[origin]
    : origin
  const lines = [
    zh
      ? '验收 · ' +
        scope +
        ' · 共 ' +
        rows.length +
        ' 项，文件条件符合 ' +
        matched +
        ' 项，待跟进 ' +
        result.next.length +
        ' 项'
      : 'Review · ' +
        scope +
        ' · ' +
        rows.length +
        ' total, ' +
        matched +
        ' file matches, ' +
        result.next.length +
        ' to follow up',
    zh
      ? '仅核对所列条件，外部结果未经独立验证。'
      : 'Only listed predicates checked. External reports are unverified.',
  ]
  rows.forEach((row, i) => {
    const info = [describe(active[i], zh)]
    if (row.baselineOrigin) info.push((zh ? '基线来源 ' : 'baseline source ') + row.baselineOrigin)
    if (row.source) info.push(row.source + ' / ' + row.outcome + ' / ' + row.detail)
    if (row.conflict)
      info.push(
        (zh ? '报告冲突，请复核 ' : 'Conflicting report, recheck ') +
          row.conflict.source +
          ' / ' +
          row.conflict.outcome +
          ' / ' +
          row.conflict.detail
      )
    if (row.changed?.length) info.push((zh ? '变动 ' : 'changed ') + row.changed.join(', '))
    if (row.missing?.length) info.push((zh ? '缺少 ' : 'missing ') + row.missing.join(', '))
    lines.push('[' + labels[lang][row.status] + '] ' + row.id + ' · ' + row.title)
    if (info.some(Boolean)) lines.push('  ' + info.filter(Boolean).join(' · '))
  })
  for (const change of result.appliedChanges) {
    const action = change.replacedBy
      ? change.id + ' → ' + change.replacedBy
      : (zh ? '已取消 ' : 'Cancelled ') + change.id
    lines.push(action + ' · ' + change.reason)
  }
  if (!rows.length)
    lines.push(zh ? '没有有效要求，不能判为通过。' : 'No active requirements. No passing verdict.')
  for (const hint of result.reminders)
    lines.push(
      (zh ? '相同文件曾报告失败 · ' : 'Previous failure on a related file · ') +
        hint.from +
        ' → ' +
        hint.id +
        ' · ' +
        hint.detail
    )
  if (record.progress)
    lines.push(
      (zh ? '上次进度 · ' : 'Last progress · ') + record.progress.id + ' · ' + record.progress.done
    )
  if (result.resume)
    lines.push((zh ? '下一步 · ' : 'Next step · ') + result.resume.id + ' · ' + result.resume.next)
  for (const lesson of record.lessons) lines.push((zh ? '避免重犯 · ' : 'Remember · ') + lesson)
  if (result.next.length) lines.push((zh ? '待跟进 · ' : 'Follow up · ') + result.next.join(', '))
  return lines.join('\n')
}

const revisedFormat = 'AskSlice/audit/2'

// All IDs, including retired ones, stay reserved. Only explicit decisions retire a rule.
function revise(old, additions, changes) {
  const previous = list(old.requirements).map(rule)
  const requirements = [...previous]
  const byId = new Map(previous.map((r) => [r.id, r]))
  const retired = new Set()
  const targets = new Set()
  const history = []
  function retire(id, reason, replacedBy) {
    expect(byId.has(id) && !retired.has(id), 'Change needs an active ID from the previous record')
    retired.add(id)
    if (replacedBy !== null) {
      expect(
        byId.has(replacedBy) && !retired.has(replacedBy) && !targets.has(replacedBy),
        'Invalid replacement history'
      )
      targets.add(replacedBy)
    }
    history.push({ id, reason: line(reason), replacedBy })
  }
  if (old.format === revisedFormat) {
    for (const item of list(old.history)) {
      object(item, ['id', 'reason', 'replacedBy'])
      retire(item.id, item.reason, item.replacedBy)
    }
  }
  const prior = new Set(previous.map((r) => r.id))
  const updates = []
  for (const change of list(changes)) {
    object(change, ['id', 'reason', 'replaceWith', 'cancel'])
    expect(prior.has(change.id), 'Use an ID from the previous record')
    const cancel = own(change, 'cancel')
    expect(
      cancel ? change.cancel === true && !own(change, 'replaceWith') : own(change, 'replaceWith'),
      'Specify either replaceWith or cancel:true'
    )
    let newId = null
    if (!cancel) {
      const replacement = rule(change.replaceWith)
      expect(!byId.has(replacement.id), 'Replacement needs a new ID')
      byId.set(replacement.id, replacement)
      requirements.push(replacement)
      newId = replacement.id
    }
    retire(change.id, change.reason, newId)
    updates.push(history.at(-1))
  }
  requirements.push(...list(additions).map(rule))
  list(requirements)
  expect(requirements.length, 'Provide at least one requirement')
  unique(requirements.map((r) => r.id))
  const active = requirements.filter((r) => !retired.has(r.id))
  return { previous, requirements, history, active, updates }
}

function bookmark(value, rules, files, previous = false) {
  if (value === null) return null
  object(value, ['id', 'done', 'next', ...(previous ? ['hashes'] : [])])
  const rule = rules.get(value.id)
  expect(rule, 'Progress needs an open, active requirement ID')
  const paths = rule.watch ?? []
  const hashes = previous
    ? list(value.hashes, 12).map(stamp)
    : paths.map((p) => {
        expect(files.has(p), 'Supply watched files when saving progress')
        return digest(files.get(p))
      })
  expect(hashes.length === paths.length, 'Incomplete progress fingerprints')
  return { id: value.id, done: line(value.done), next: line(value.next), hashes }
}

// A record carries rules and attributed reports, never trusted verdicts or source bodies.
function audit(input, local) {
  if (input?.view === 'compare') {
    object(input, ['view', 'before', 'files', 'allow', 'language'])
    expect(!local || !own(input, 'files'), 'Choose only one input source')
    return require('./compare.cjs').compare(
      input.before, local ? local.files : input.files, input.allow, input.language
    )
  }
  object(input, [
    'requirements',
    'record',
    'files',
    'reports',
    'lessons',
    'language',
    'changes',
    'progress',
    'view',
  ])
  const get = (k, d) => (own(input, k) ? input[k] : d)
  const old = get('record', { format, requirements: [], baselines: [], reports: [], lessons: [] })
  const view = get('view', 'full')
  expect(['full', 'brief'].includes(view), 'Use full or brief')
  if (view === 'brief') {
    expect(own(input, 'record'), 'A brief requires the saved record')
    object(input, ['record', 'files', 'language', 'view'])
  }
  const v2 = old?.format === revisedFormat
  object(old, [
    'format',
    'requirements',
    'baselines',
    'reports',
    'lessons',
    ...(v2 ? ['history', 'progress'] : []),
  ])
  expect(v2 || old.format === format, 'Unsupported audit record')
  const language = get('language', 'en')
  expect(language === 'en' || language === 'zh', 'Use en or zh')
  expect(!local || !own(input, 'files'), 'Choose only one input source')
  const data = local ? local.files : get('files', [])
  validate(data)
  for (const f of data) object(f, ['path', 'text'])
  expect(
    data.every((f) => !/[\ud800-\udfff]/u.test(f.text)),
    'Invalid Unicode text'
  )
  const files = new Map(data.map((f) => [path(f.path), f.text]))
  const origin = local ? local.origin : own(input, 'files') ? 'inline' : 'none'
  const {
    previous,
    requirements,
    history,
    active,
    updates: changes,
  } = revise(old, get('requirements', []), get('changes', []))
  const byId = new Map(active.map((r) => [r.id, r]))
  const oldProgress = v2
    ? bookmark(old.progress, new Map(previous.map((r) => [r.id, r])), files, true)
    : null
  if (oldProgress)
    expect(!old.history.some((h) => h.id === oldProgress.id), 'Retired progress in record')
  const baselines = new Map()
  for (const b of list(old.baselines)) {
    object(b, ['id', 'hash', 'origin'])
    expect(
      previous.some((r) => r.id === b.id && r.kind === 'unchanged') && !baselines.has(b.id),
      'Unexpected baseline'
    )
    baselines.set(b.id, { id: b.id, hash: stamp(b.hash), origin: originOf(b.origin) })
  }
  expect(
    previous.filter((r) => r.kind === 'unchanged').length === baselines.size,
    'Missing original baseline'
  )
  // Rewording or re-adding protection must not bless an edited file as its own original.
  const originals = new Map()
  for (const r of previous) {
    if (r.kind === 'unchanged' && !originals.has(r.path)) originals.set(r.path, baselines.get(r.id))
  }
  for (const r of active) {
    if (r.kind === 'unchanged' && !baselines.has(r.id) && originals.has(r.path))
      baselines.set(r.id, { ...originals.get(r.path), id: r.id })
  }
  const reports = list(old.reports, 300).map((e) =>
    reportFor(
      previous.find((r) => r.id === e?.id),
      e,
      true,
      files
    )
  )
  const updates = list(get('reports', []))
  unique(updates.map((e) => e?.id))
  for (const e of updates) reports.push(reportFor(byId.get(e?.id), e, false, files, origin))
  list(reports, 300)
  const lessons = [
    ...new Set([...list(old.lessons, 30), ...list(get('lessons', []), 30)].map((s) => line(s))),
  ]
  list(lessons, 30)
  const rows = active.map((r) =>
    evaluate(
      r,
      files,
      baselines,
      reports.filter((e) => e.id === r.id),
      origin
    )
  )
  expect(
    baselines.size === requirements.filter((r) => r.kind === 'unchanged').length,
    'Select protected files before starting an unchanged check'
  )
  const next = rows.filter((r) => r.status !== 'matched').map((r) => r.id)
  const progress = own(input, 'progress')
    ? bookmark(input.progress, new Map(next.map((id) => [id, byId.get(id)])), files)
    : oldProgress && next.includes(oldProgress.id)
      ? oldProgress
      : null
  const extended = v2 || history.length > 0 || progress !== null
  const record = {
    format: extended ? revisedFormat : format,
    requirements,
    baselines: [...baselines.values()],
    reports,
    lessons,
    ...(extended ? { history, progress } : {}),
  }
  const result = {
    language,
    origin,
    matched: rows.length - next.length,
    rows,
    next,
    record,
    appliedChanges: changes,
  }
  let drift = null
  if (progress && progress.hashes.length) {
    const paths = byId.get(progress.id).watch
    if (paths.some((p) => !files.has(p))) drift = 'missing'
    else if (paths.some((p, i) => digest(files.get(p)) !== progress.hashes[i])) drift = 'stale'
  }
  Object.assign(result, resumeWork(result, active, drift))
  if (view === 'brief') return compact(result, labels[language])
  return { ...result, summary: render(result, language, active) }
}
module.exports = { audit, kinds, sources, outcomes }
