'use strict'
// Consume Node test events, ignoring stdout, assertion values and stack traces.
const path = require('node:path')
module.exports = async function* reporter(events) {
  const rows = []
  for await (const { type, data } of events) {
    if (type !== 'test:pass' && type !== 'test:fail') continue
    const error = data.details?.error
    const status = data.skip
      ? 'skip'
      : data.todo
        ? 'todo'
        : type === 'test:pass'
          ? 'pass'
          : error?.cause?.code === 'ERR_ASSERTION'
            ? 'assertion'
            : 'error'
    const file = path
      .relative(process.cwd(), data.file || '')
      .split(path.sep)
      .join('/')
    rows.push({ file, name: data.name, status })
  }
  yield JSON.stringify(rows)
}
