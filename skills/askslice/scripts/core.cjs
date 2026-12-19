'use strict'

/* Source selection, bounded context and edit checks shared by all plugin adapters. */
const Slice = (() => {
  const MAX_FILES = 150,
    MAX_FILE = 180000,
    MAX_TOTAL = 900000
  const validPath = (p) =>
    typeof p === 'string' &&
    p.length <= 200 &&
    p
      .split('/')
      .every(
        (s) =>
          s &&
          !/^[. ]|[. ]$|[\\/:*?"<>|\x00-\x1f\x7f]/.test(s) &&
          !/^(node_modules|dist|vendor|build|coverage|__pycache__|id_rsa|id_ed25519|credentials(\.json)?|secrets?\..+|(?:con|prn|aux|nul|com\d|lpt\d)(?:\..*)?)$/i.test(
            s
          )
      ) &&
    !/\.(pem|pfx|p12|key|env|der|keystore|exe|dll|zip|jar|wasm|so|woff2?|jpe?g|png|gif|webp|pdf|mp[34]|mov|ico|sqlite|class|lock)$/i.test(
      p
    )
  const clean = (s) => s.replace(/\r\n?/g, '\n')
  const lines = (s) => s.split('\n')
  const size = (files) => files.reduce((n, f) => n + f.text.length, 0)
  function validate(files) {
    const names = new Set()
    const directories = new Set()
    if (!Array.isArray(files) || files.length > MAX_FILES) throw Error('limits')
    for (const f of files) {
      if (
        !f ||
        !validPath(f.path) ||
        typeof f.text !== 'string' ||
        f.text.includes('\0') ||
        names.has(f.path.toLowerCase()) ||
        f.text.length > MAX_FILE
      )
        throw Error('invalidFile')
      const name = f.path.toLowerCase()
      if (directories.has(name)) throw Error('invalidFile')
      let slash = name.indexOf('/')
      while (slash !== -1) {
        const dir = name.slice(0, slash)
        if (names.has(dir)) throw Error('invalidFile')
        directories.add(dir)
        slash = name.indexOf('/', slash + 1)
      }
      names.add(name)
    }
    if (size(files) > MAX_TOTAL) throw Error('limits')
  }
  function tools(files, req, limit = 12000) {
    const out = []
    const cache = new Map()
    function rowsOf(file) {
      if (!cache.has(file)) cache.set(file, lines(file.text))
      return cache.get(file)
    }
    let left = limit
    function excerpt(f, from, to) {
      const rows = rowsOf(f),
        start = Math.max(1, from)
      const end = Math.min(rows.length, to, start + 119)
      if (start > end) return { path: f.path, error: 'range', lines: rows.length }
      const raw = rows.slice(start - 1, end).join('\n')
      const text = raw.slice(0, left).replace(/[\ud800-\udbff]$/, '')
      left -= text.length
      return {
        path: f.path,
        from: start,
        to: start + lines(text).length - 1,
        text,
        truncated: text.length < raw.length || end < Math.min(rows.length, to),
      }
    }
    for (const r of (Array.isArray(req.read) ? req.read : []).slice(0, 8)) {
      const f = files.find((f) => f.path === r?.path)
      if (!f) {
        out.push({ error: 'unknown or excluded path' })
        continue
      }
      if (left <= 0) break
      const from = Number.isSafeInteger(r.from) ? Math.max(1, r.from) : 1
      out.push(excerpt(f, from, Number.isSafeInteger(r.to) ? r.to : from + 39))
    }
    for (const term of (Array.isArray(req.find) ? req.find : []).slice(0, 4)) {
      if (typeof term !== 'string' || !term || term.length > 100) continue
      const hits = []
      for (const f of files) {
        if (hits.length >= 6 || left <= 0) break
        const rows = rowsOf(f)
        for (let i = 0; i < rows.length && hits.length < 6 && left > 0; i++) {
          if (rows[i].includes(term)) hits.push(excerpt(f, i, i + 2))
        }
      }
      out.push({ find: term, hits })
    }
    return { results: out, limitReached: left <= 0 }
  }

  // Prefer referenced stack frames over file prefixes. Only trust the local file list.
  function context(files, question) {
    const read = []
    const normalized = question.replaceAll('\\', '/')
    const names = new Map()
    for (const f of files) {
      const name = f.path.split('/').pop()
      if (!names.has(name)) names.set(name, [])
      names.get(name).push(f)
    }
    for (const m of normalized.matchAll(
      /(?:^|[\s("'\/])([^\s():/"']+\.\w+)(?::|["'], line )(\d+)/gm
    )) {
      const options = names.get(m[1]) || []
      let file
      if (options.length === 1) file = options[0]
      else if (options.length > 1) {
        // A basename alone cannot choose between e.g. web/index.ts and api/index.ts.
        const end = m.index + m[0].indexOf(m[1]) + m[1].length
        const suffix = normalized.slice(Math.max(0, end - 201), end)
        const exact = options.filter(
          (f) =>
            suffix.endsWith(f.path) &&
            (suffix === f.path || /[\s("'\/]/.test(suffix.at(-f.path.length - 1)))
        )
        if (exact.length) file = exact.sort((a, b) => b.path.length - a.path.length)[0]
        if (file?.path === m[1] && suffix.endsWith('/' + m[1])) file = undefined
      }
      const at = Number(m[2])
      if (!file || !at || at > lines(file.text).length) continue
      if (read.some((r) => r.path === file.path && r.from <= at && at <= r.to)) continue
      read.push({ path: file.path, from: Math.max(1, at - 18), to: at + 18 })
      if (read.length >= 4) break
    }
    const lower = normalized.toLowerCase()
    const priority = (f) =>
      lower.includes(f.path.toLowerCase())
        ? 2
        : Number(lower.includes(f.path.split('/').pop().toLowerCase()))
    for (const f of [...files].sort((a, b) => priority(b) - priority(a))) {
      if (!read.some((r) => r.path === f.path)) read.push({ path: f.path, from: 1, to: 120 })
    }
    return tools(files, { read })
  }
  function prepare(files, e) {
    const file = files.find((f) => f.path === e.path)
    const before = e.before
    if (!validPath(e.path) || e.after.includes('\0')) return { error: 'invalidFile' }
    if (e.create) {
      if (file || before || !e.after) return { error: 'collision' }
    } else {
      if (!file?.enabled) return { error: 'excluded' }
      if (!before || !file.text.includes(before)) return { error: 'mismatch' }
      if (file.text.indexOf(before) !== file.text.lastIndexOf(before)) return { error: 'ambiguous' }
      if (before === e.after) return { error: 'same' }
    }
    const base = file?.text ?? null
    const result = e.create ? e.after : base.replace(before, () => e.after)
    try {
      validate([...files.filter((f) => f !== file), { path: e.path, text: result }])
    } catch {
      return { error: 'limits' }
    }
    return { base, result }
  }
  function restore(data) {
    if (data?.format !== 'AskSlice/1') throw Error('invalidFile')
    validate(data.files)
    return {
      files: data.files.map((f) => ({ path: f.path, text: clean(f.text) })),
      goal: typeof data.goal === 'string' ? data.goal.slice(0, 4000) : '',
    }
  }
  return {
    MAX_FILES,
    MAX_FILE,
    MAX_TOTAL,
    validate,
    validPath,
    size,
    clean,
    tools,
    context,
    prepare,
    restore,
  }
})()
module.exports = Slice
