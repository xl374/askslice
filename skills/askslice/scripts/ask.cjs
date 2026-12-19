#!/usr/bin/env node
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { call, tools } = require('./tools.cjs')
const { load } = require('./load.cjs')
const S = require('./core.cjs')

// Only CLI arguments supplied by the host can select local paths.
// A model tool payload is never interpreted as permission to open a path.
function selected(names) {
  if (!names.length || names.length > S.MAX_FILES) throw Error('Select 1 to 150 paths')
  const root = fs.realpathSync('.')
  const files = []
  for (const name of names) {
    const relative = name.split(path.sep).join('/')
    if (!S.validPath(relative)) throw Error('Select relative source paths only')
    const target = path.join(root, relative)
    if (fs.realpathSync(target) !== target) throw Error('Symlinks are not supported')
    const info = fs.lstatSync(target)
    if (!info.isFile() || info.size > S.MAX_FILE * 4)
      throw Error('Expected a small regular text file')
    const text = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(target))
    files.push({ path: relative, text })
    S.validate(files)
  }
  return { files }
}

module.exports = { selected }
if (require.main === module)
  try {
    const [file, ...rest] = process.argv.slice(2)
    if (file === '--list') console.log(JSON.stringify(tools, null, 2))
    else if (file === '--help')
      console.log(
        'node ask.cjs [request.json|-] [project.zip|project.json|--files path ...] [--zip]\nUse --list for all tool schemas. --zip emits binary ZIP data for askslice_export.'
      )
    else {
      const { name, arguments: args } = JSON.parse(
        fs.readFileSync(file && file !== '-' ? file : 0, 'utf8')
      )
      const binary = rest.at(-1) === '--zip'
      if (binary) rest.pop()
      if (rest.length && (args?.files || args?.zipBase64))
        throw Error('Choose either a local input or inline files')
      if (rest.length > 1 && rest[0] !== '--files') throw Error('Specify only one bundle')
      const local =
        rest[0] === '--files' ? selected(rest.slice(1)) : rest.length ? load(rest[0]) : null
      const result = call(name, args || {}, local)
      if (binary) {
        if (!result.zipBase64) throw Error('Only askslice_export supports --zip')
        if (result.skipped) throw Error('Input contained skipped files. Review the import first.')
        process.stdout.write(Buffer.from(result.zipBase64, 'base64'))
      } else console.log(JSON.stringify(result, null, 2))
    }
  } catch (e) {
    console.error(e.message)
    process.exitCode = 1
  }
