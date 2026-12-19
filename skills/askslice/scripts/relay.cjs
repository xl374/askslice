'use strict'

// Pasteable handoffs need to work even when the recipient has no tools.
// A note contains no file bodies. The optional excerpt is supplied explicitly.
const { createHash } = require('node:crypto')
const { validPath } = require('./core.cjs')
const fields = [
  'project',
  'goal',
  'requirements',
  'changes',
  'avoid',
  'checks',
  'open',
  'excerpt',
  'next',
]
const lists = new Set(['requirements', 'changes', 'avoid', 'checks', 'open'])
const copy = {
  zh: {
    start: '请直接做下面的下一步，以我最新的要求为准。缺少关键材料时，只问最必要的一件事。',
    labels: [
      '项目',
      '目标',
      '要保留',
      '已完成',
      '别再做',
      '之前的检查',
      '还没确认',
      '可用材料',
      '下一步',
    ],
    end: '我说“接力”时，请更新这份进度，去掉隐私信息，让下一个 AI 能接着做。',
    defaultNext: '先完成最有用且不依赖额外授权的一步。',
    unchecked: '尚未验证',
    hidden: '[已隐藏]',
  },
  en: {
    start:
      'Continue with the next step below. Follow my latest instructions. If blocked, ask for just the one thing you need most.',
    labels: [
      'Project',
      'Goal',
      'Keep',
      'Done',
      'Avoid',
      'Reported checks',
      'Still open',
      'Material',
      'Next',
    ],
    end: 'When I say “handoff”, update this note for the next AI and leave out private details.',
    defaultNext: 'Take the first useful step that needs no further permission.',
    unchecked: 'Unverified',
    hidden: '[hidden]',
  },
  es: {
    start:
      'Continúa con el siguiente paso. Respeta mis últimas instrucciones. Si falta algo imprescindible, pregunta solo por eso.',
    labels: [
      'Proyecto',
      'Objetivo',
      'Mantener',
      'Hecho',
      'Evitar',
      'Pruebas indicadas',
      'Pendiente',
      'Material',
      'Siguiente paso',
    ],
    end: 'Cuando diga «relevo», actualiza esta nota para la siguiente IA y quita los datos privados.',
    defaultNext: 'Avanza con el primer paso útil que no requiera otro permiso.',
    unchecked: 'Sin verificar',
    hidden: '[oculto]',
  },
  ja: {
    start:
      '最新の要望に従い、次の作業を進めてください。必要な情報が足りない場合だけ、最も重要な一点を質問してください。',
    labels: [
      'プロジェクト',
      '目標',
      '守ること',
      '完了',
      '避けること',
      '以前の確認',
      '未解決',
      '資料',
      '次の作業',
    ],
    end: '「引き継ぎ」と言ったら、個人情報を除き、次の AI 用にこのメモを更新してください。',
    defaultNext: '新たな許可を必要としない作業から進めてください。',
    unchecked: '未確認',
    hidden: '[非表示]',
  },
  fr: {
    start:
      'Passe à la prochaine étape en suivant mes dernières consignes. Si tu es bloqué, demande uniquement ce qui te manque le plus.',
    labels: [
      'Projet',
      'Objectif',
      'À conserver',
      'Terminé',
      'À éviter',
      'Vérifications signalées',
      'À confirmer',
      'Contenu',
      'Prochaine étape',
    ],
    end: 'Quand je dis « relais », actualise cette note pour la prochaine IA et retire les données privées.',
    defaultNext: 'Commence par une action utile qui ne demande pas d’autorisation supplémentaire.',
    unchecked: 'Non vérifié',
    hidden: '[masqué]',
  },
  pt: {
    start:
      'Continue com o próximo passo e siga minhas últimas instruções. Se algo impedir o avanço, pergunte apenas o essencial.',
    labels: [
      'Projeto',
      'Objetivo',
      'Manter',
      'Concluído',
      'Evitar',
      'Verificações informadas',
      'Pendente',
      'Material',
      'Próximo passo',
    ],
    end: 'Quando eu disser “passar adiante”, atualize esta nota para a próxima IA e remova os dados privados.',
    defaultNext: 'Comece por uma ação útil que não exija outra autorização.',
    unchecked: 'Não verificado',
    hidden: '[oculto]',
  },
  de: {
    start:
      'Fahre mit dem nächsten Schritt fort. Beachte meine neuesten Angaben. Falls etwas fehlt, frage nur nach dem Wichtigsten.',
    labels: [
      'Projekt',
      'Ziel',
      'Beibehalten',
      'Erledigt',
      'Vermeiden',
      'Gemeldete Prüfungen',
      'Noch offen',
      'Material',
      'Nächster Schritt',
    ],
    end: 'Wenn ich „Übergabe“ sage, aktualisiere die Notiz für die nächste KI und entferne private Daten.',
    defaultNext: 'Beginne mit einem sinnvollen Schritt, der keine weitere Freigabe benötigt.',
    unchecked: 'Ungeprüft',
    hidden: '[verborgen]',
  },
  ko: {
    start:
      '최근 요청을 우선하고 다음 단계부터 진행해 주세요. 꼭 필요할 때만 가장 중요한 한 가지를 물어보세요.',
    labels: [
      '프로젝트',
      '목표',
      '유지할 내용',
      '완료',
      '피할 일',
      '이전 확인 사항',
      '미확인',
      '자료',
      '다음 단계',
    ],
    end: '“인계”라고 하면 개인 정보를 빼고 다음 AI를 위해 이 메모를 갱신해 주세요.',
    defaultNext: '추가 허가 없이 할 수 있는 유용한 작업부터 시작해 주세요.',
    unchecked: '확인되지 않음',
    hidden: '[숨김]',
  },
  ar: {
    start:
      'تابع من الخطوة التالية وفق أحدث تعليماتي. إذا تعذّر التقدم، اسأل فقط عن أهم معلومة ناقصة.',
    labels: [
      'المشروع',
      'الهدف',
      'المطلوب الحفاظ عليه',
      'المنجز',
      'ما يجب تجنبه',
      'فحوص سابقة',
      'غير محسوم',
      'المواد',
      'الخطوة التالية',
    ],
    end: 'عندما أقول «تسليم» حدّث هذه المذكرة للمساعد التالي واحذف المعلومات الخاصة.',
    defaultNext: 'ابدأ بأول خطوة مفيدة لا تتطلب إذناً إضافياً.',
    unchecked: 'لم يتم التحقق',
    hidden: '[محجوب]',
  },
}
const languages = Object.keys(copy)
function locale(goal) {
  if (/[\u3040-\u30ff]/u.test(goal)) return 'ja'
  if (/\p{Script=Hangul}/u.test(goal)) return 'ko'
  if (/\p{Script=Han}/u.test(goal)) return 'zh'
  if (/\p{Script=Arabic}/u.test(goal)) return 'ar'
  return 'en'
}
const sensitive = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/gi,
  /\bBearer[\t ]+[^\s,，；;]+/gi,
  /(?:https?:\/\/)[^\s/?#@]+:[^\s/?#@]+@[^\s]+/gi,
  /(?:\b(?:pass(?:word|wd)|api[_ -]?key|secret|access[_ -]?token|authorization|token)|密钥|密码|口令)["']?[ \t]*[:=：][ \t]*(?:"[^"\n]*"|'[^'\n]*'|[^\s,，;；。]+)/gi,
  /\b(?:sk-|gh[pousr]_|github_pat_)[A-Za-z0-9_-]{12,}\b/g,
  /[A-Za-z0-9._%+-]{1,100}@[A-Za-z0-9.-]{1,150}\.[A-Za-z]{2,24}\b/g,
  /(?:\+?86[- ]?)?\b1[3-9]\d{9}\b/g,
]
function redact(value, replacement) {
  let out = value
  for (const pattern of sensitive) out = out.replace(pattern, replacement)
  return out
}
function fingerprint(versions) {
  const sorted = versions
    .map((f) => [f.path, f.version])
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return createHash('sha256').update(JSON.stringify(sorted)).digest('hex')
}
function makeHandoff(args, versions) {
  const language = args.language || locale(args.goal)
  const lang = copy[language]
  let redacted = false
  const normalize = (input, multi = false) => {
    const value = input
      .replace(/\r\n?/g, '\n')
      .replace(/[\u2028\u2029]/g, '\n')
      .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
    const out = redact(value, lang.hidden)
    if (out !== value) redacted = true
    return multi ? out : out.replace(/\s+/gu, ' ').trim()
  }
  const details = { language }
  for (const field of fields) {
    if (lists.has(field)) {
      details[field] = [...new Set((args[field] || []).map((s) => normalize(s)).filter(Boolean))]
    } else if (args[field]) details[field] = normalize(args[field], field === 'excerpt')
  }
  if (!details.goal) throw Error('Describe what you want to achieve in goal.')
  details.next ||= lang.defaultNext
  const sep = ['zh', 'ja'].includes(language) ? '：' : ': '
  const lines = [lang.start]
  for (const [i, field] of fields.entries()) {
    const items = lists.has(field) ? details[field] : [details[field]]
    if (field === 'checks' && !items.length) lines.push(lang.labels[i] + sep + lang.unchecked)
    for (const text of items) {
      if (!text) continue
      if (field === 'excerpt') {
        lines.push(lang.labels[i] + sep.trimEnd())
        for (const row of text.split('\n')) lines.push('│ ' + row)
      } else lines.push(lang.labels[i] + sep + text)
    }
  }
  lines.push(lang.end)
  // A single stamp keeps the portable note short. The full checkpoint retains path detail.
  if (versions.length) lines.push(`[AskSlice/2 ${versions.length} ${fingerprint(versions)}]`)
  const note = lines.join('\n')
  if (note.length > 16000)
    throw Error(
      'Please shorten the handoff. Keep only the latest requirements and essential context.'
    )
  return { note, redacted, checkpoint: { format: 'AskSlice/checkpoint-1', ...details, versions } }
}
function parseNote(input) {
  const lines = input.replace(/\r\n?/g, '\n').trim().split('\n')
  const language = languages.find((k) => lines.some((s) => s.trim() === copy[k].start))
  if (!language)
    throw Error(
      'Use the complete AskSlice note, including the first line, or continue from the plain text without automatic comparison.'
    )
  const lang = copy[language]
  const start = lines.findIndex((s) => s.trim() === lang.start)
  const end = lines.findIndex((s, i) => i > start && s.trim() === lang.end)
  if (end < 0) throw Error('Incomplete note. Copy through the last line.')
  const info = { language }
  for (const f of lists) info[f] = []
  const excerpt = []
  let inExcerpt = false
  for (let i = start + 1; i < end; i++) {
    const line = lines[i].trimStart()
    if (inExcerpt && line.startsWith('│')) {
      excerpt.push(line.slice(1).replace(/^ /, ''))
      continue
    }
    if (!line) continue
    const at = line.search(/[:：]/u)
    const key = at < 0 ? null : fields[lang.labels.indexOf(line.slice(0, at).trim())]
    if (!key) throw Error('Unrecognized note line. Use the original note for automatic comparison.')
    const value = line.slice(at + 1).trim()
    inExcerpt = key === 'excerpt'
    if (inExcerpt && !value) continue
    if (lists.has(key)) {
      if (value && !(key === 'checks' && value === lang.unchecked)) info[key].push(value)
    } else {
      if (Object.hasOwn(info, key)) throw Error('Repeated note field')
      info[key] = value
    }
  }
  if (excerpt.length) info.excerpt = excerpt.join('\n')
  if (!info.goal || !info.next) throw Error('Missing goal or next step in note')
  const tail = lines
    .slice(end + 1)
    .map((s) => s.trim())
    .filter((s) => s && !/^\x60{3}$/.test(s))
  if (!tail.length) return { info }
  const match = tail[0].match(/^\[AskSlice\/2 (\d{1,3}) ([a-f0-9]{64})\]$/)
  if (tail.length !== 1 || !match)
    throw Error('Incomplete file stamp or extra text. Include just the note.')
  return { info, stamp: match[2], count: Number(match[1]) }
}
function resume(args, inventory, hasSource) {
  if (!!args.checkpoint === !!args.note) throw Error('Supply either note or checkpoint, not both.')
  const parsed = args.note ? parseNote(args.note) : null
  const info = parsed?.info ?? args.checkpoint
  const before = info.versions
  const prior = before?.length ?? parsed?.count ?? 0
  const changed = [],
    missing = [],
    added = [],
    unchanged = []
  const current = new Map(inventory.map((f) => [f.path, f.version]))
  let comparison = 'untracked'
  if (before) {
    const old = new Map(before.map((v) => [v.path, v.version]))
    if (
      old.size !== before.length ||
      before.some((v) => !validPath(v.path) || !/^[0-9a-f]{64}$/.test(v.version))
    )
      throw Error('Invalid checkpoint')
    if (hasSource && before.length) {
      for (const [path, v] of old) {
        if (!current.has(path)) missing.push(path)
        else if (current.get(path) !== v) changed.push(path)
        else unchanged.push(path)
      }
      for (const path of current.keys()) if (!old.has(path)) added.push(path)
    }
  }
  if (prior) {
    if (!hasSource) comparison = 'needs_source'
    else if (parsed)
      comparison =
        parsed.count === inventory.length && parsed.stamp === fingerprint(inventory)
          ? 'same'
          : 'different'
    else comparison = changed.length + missing.length + added.length ? 'different' : 'same'
  }
  const verification =
    comparison === 'different'
      ? 'stale'
      : comparison === 'needs_source'
        ? 'needs_source'
        : info.checks?.length
          ? 'reported_only'
          : 'unverified'
  return {
    project: info.project,
    goal: info.goal,
    next: info.next || '',
    requirements: info.requirements || [],
    previousChanges: info.changes || [],
    avoid: info.avoid || [],
    stillOpen: info.open || [],
    excerpt: info.excerpt,
    reportedChecks: info.checks || [],
    verification,
    comparison,
    detail: before?.length ? 'paths' : parsed?.stamp ? 'selection' : 'none',
    changed,
    missing,
    added,
    unchanged,
    versions: inventory,
  }
}
module.exports = { languages, makeHandoff, parseNote, resume }
