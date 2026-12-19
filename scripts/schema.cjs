'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { printWidth } = require('../.prettierrc.json')
const { openapi } = require('../http.cjs')
const { tools } = require('../skills/askslice/scripts/tools.cjs')

// Match the repository's two-space JSON style, including short string arrays.
// Sync also works in a clean checkout without installing or fetching Prettier.
function writeJson(file, data) {
  const json = JSON.stringify(data, null, 2).replace(
    /^( *"[^"\n]+": )(\[\n(?: +".*",?\n)+ *\])(,?)$/gm,
    (line, key, array, comma) => {
      const items = JSON.parse(array).map((item) => JSON.stringify(item))
      const compact = key + '[' + items.join(', ') + ']' + comma
      return compact.length <= printWidth ? compact : line
    }
  )
  fs.writeFileSync(path.resolve(__dirname, '..', file), json + '\n')
}

function schemas() {
  writeJson('docs/openapi.json', openapi('https://your-server.example'))
  writeJson('skills/askslice/references/tools.json', tools)
}

if (require.main === module) schemas()
module.exports = { schemas, writeJson }
