'use strict'
const fs = require('node:fs')
const Archive = require('./archive.cjs')
const { restore } = require('./core.cjs')
function load(path) {
  const info = fs.statSync(path)
  if (!info.isFile() || info.size > 25e6) throw Error('Expected a local file up to 25 MB')
  const bytes = fs.readFileSync(path)
  if (/\.zip$/i.test(path)) return Archive.extract(bytes)
  const data = JSON.parse(bytes.toString('utf8'))
  if (data.format === 'AskSlice/1') return restore(data)
  if (Array.isArray(data.files)) return restore({ format: 'AskSlice/1', files: data.files })
  throw Error('Expected a JSON object with files or a ZIP')
}
module.exports = { load }
