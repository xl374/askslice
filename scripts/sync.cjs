'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { schemas, writeJson } = require('./schema.cjs')
const root = path.resolve(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const write = (file, data) => fs.writeFileSync(path.join(root, file), data)
const { version } = JSON.parse(read('package.json'))
if (typeof version !== 'string' || !version) throw Error('Missing package.json version')

for (const file of [
  'manifest.json',
  '.claude-plugin/plugin.json',
  '.codex-plugin/plugin.json',
  'gemini-extension.json',
  'qwen-extension.json',
]) {
  const manifest = JSON.parse(read(file))
  manifest.version = version
  writeJson(file, manifest)
}

// Rebase links only in the top-level copy of the versioned skill.
const source = 'skills/askslice/SKILL.md'
const guide = read(source)
const field = /^  version: "[^"]*"$/m
if (!field.test(guide)) throw Error('Missing version in ' + source)
const skill = guide.replace(field, () => '  version: ' + JSON.stringify(version))
write(source, skill)
write('SKILL.md', skill.replace(/\]\((scripts|references|audit)\//g, '](skills/askslice/$1/'))
schemas()
