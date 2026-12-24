#!/usr/bin/env node
'use strict'
// Keep the original ten-tool transport available for existing integrations.
const { rpc } = require('./mcp.cjs')
const { load } = require('./skills/askslice/scripts/load.cjs')
const { audit } = require('./skills/askslice/audit/audit.cjs')
const tool = require('./skills/askslice/audit/tool.cjs')
function dispatch(request, readBundle) {
  if (
    request?.jsonrpc === '2.0' &&
    Object.hasOwn(request, 'id') &&
    request.method === 'tools/call' &&
    request.params?.name === tool.name
  ) {
    let result
    try {
      const input = request.params.arguments
      const local =
        readBundle && input && !Object.hasOwn(input, 'files')
          ? { origin: 'bundle', files: readBundle().files }
          : undefined
      const data = audit(input, local)
      result = { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data }
    } catch (e) {
      result = { isError: true, content: [{ type: 'text', text: e.message }] }
    }
    return { jsonrpc: '2.0', id: request.id, result }
  }
  const reply = rpc(request, readBundle)
  if (reply?.result && request.method === 'tools/list')
    reply.result.tools = [...reply.result.tools, tool]
  if (reply?.result && request.method === 'initialize')
    reply.result.instructions +=
      ' Use askslice_audit for acceptance reviews. Distinguish file checks from external reports.'
  return reply
}
function main(args) {
  if (args.length && (args.length !== 2 || args[0] !== '--bundle' || !args[1])) {
    console.error('Usage: node server.cjs [--bundle project.zip|project.json]')
    process.exitCode = 1
    return
  }
  const readBundle = args.length
    ? () => {
        try {
          return load(args[1])
        } catch {
          throw Error('Cannot load the configured AskSlice bundle')
        }
      }
    : undefined
  require('node:readline')
    .createInterface({ input: process.stdin, crlfDelay: Infinity })
    .on('line', (line) => {
      let reply
      try {
        if (line.length > 6e6) throw Error()
        reply = dispatch(JSON.parse(line), readBundle)
      } catch {
        reply = {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: 'Invalid JSON or request too large' },
        }
      }
      if (reply) process.stdout.write(JSON.stringify(reply) + '\n')
    })
}
if (require.main === module) main(process.argv.slice(2))
module.exports = { dispatch }
