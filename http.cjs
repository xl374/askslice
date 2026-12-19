#!/usr/bin/env node
'use strict'
// Optional stateless HTTP transport. Never loads files from the server.
const { createServer } = require('node:http')
const { rpc, protocols } = require('./mcp.cjs')
const { tools, call } = require('./skills/askslice/scripts/tools.cjs')

function openapi(base) {
  const paths = {}
  for (const tool of tools) {
    const schema = {
      ...tool.inputSchema,
      required: ['askslice_import', 'askslice_handoff', 'askslice_resume'].includes(tool.name)
        ? tool.inputSchema.required
        : ['files', ...tool.inputSchema.required],
    }
    paths['/v1/' + tool.name] = {
      post: {
        summary: tool.description.split('.')[0],
        description: tool.description,
        operationId: tool.name,
        security: [{ bearer: [] }],
        requestBody: { required: true, content: { 'application/json': { schema } } },
        responses: {
          200: {
            description: 'AskSlice result',
            content: {
              'application/json': { schema: { type: 'object', additionalProperties: true } },
            },
          },
        },
      },
    }
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'AskSlice',
      version: require('./package.json').version,
      description: require('./package.json').description,
    },
    servers: [{ url: base }],
    components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
    paths,
  }
}
function server({ token, base }) {
  if (typeof token !== 'string' || token.length < 24 || /\s/.test(token))
    throw Error('Set ASKSLICE_TOKEN to a private random value of at least 24 characters')
  const origin = new URL(base)
  if (
    origin.origin !== base ||
    (origin.protocol !== 'https:' &&
      !['http://localhost', 'http://127.0.0.1'].includes(origin.protocol + '//' + origin.hostname))
  )
    throw Error('Use a canonical HTTPS origin or HTTP loopback for ASKSLICE_ORIGIN')
  return createServer(async (req, res) => {
    const send = (code, obj, more = {}) => {
      res.writeHead(code, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...more,
      })
      res.end(obj === undefined ? '' : JSON.stringify(obj))
    }
    if (req.headers.origin && req.headers.origin !== base)
      return send(403, { error: 'Origin rejected' })
    if (req.url === '/openapi.json' && req.method === 'GET') return send(200, openapi(base))
    if (req.headers.authorization !== 'Bearer ' + token)
      return send(401, { error: 'Unauthorized' }, { 'WWW-Authenticate': 'Bearer' })
    if (req.method !== 'POST') return send(405, undefined, { Allow: 'POST' })
    if (req.url !== '/mcp' && !req.url.startsWith('/v1/')) return send(404, { error: 'Not found' })
    if (
      req.url === '/mcp' &&
      req.headers['mcp-protocol-version'] &&
      !protocols.includes(req.headers['mcp-protocol-version'])
    )
      return send(400, { error: 'Unsupported MCP version' })
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json')
      return send(415, { error: 'Use JSON' })
    let size = 0
    const chunks = []
    try {
      for await (const chunk of req) {
        size += chunk.length
        if (size > 6e6) return send(413, { error: 'Body too large' })
        chunks.push(chunk)
      }
      const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      if (req.url === '/mcp') {
        const reply = rpc(payload)
        return reply === null ? send(202) : send(200, reply)
      }
      return send(200, call(req.url.slice(4), payload))
    } catch (e) {
      send(400, { error: e instanceof SyntaxError ? 'Invalid JSON' : e.message })
    }
  })
}
if (require.main === module) {
  const port = Number(process.env.PORT || 8787)
  const base = process.env.ASKSLICE_ORIGIN || 'http://127.0.0.1:' + port
  server({ token: process.env.ASKSLICE_TOKEN, base }).listen(port, '127.0.0.1', () =>
    console.error('AskSlice listening on loopback port ' + port)
  )
}
module.exports = { server, openapi }
