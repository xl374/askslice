const Slice = require('./core.cjs')
const { inflateRawSync } = require('node:zlib')
// Small, bounded ZIP reader for ordinary source archives, plus a stored ZIP writer.
// File contents stay in memory. No archive entry is ever written to a filesystem.
const Archive = (() => {
  const decoder = new TextDecoder('utf-8', { fatal: true }),
    encoder = new TextEncoder()
  const table = Array.from({ length: 256 }, (_, i) => {
    for (let j = 0; j < 8; j++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1
    return i
  })
  function crc(bytes) {
    let n = -1
    for (const b of bytes) n = (n >>> 8) ^ table[(n ^ b) & 255]
    return (n ^ -1) >>> 0
  }
  function header(length, fields) {
    const view = new DataView(new ArrayBuffer(length))
    for (const [offset, n, width] of fields) {
      if (width === 4) view.setUint32(offset, n, true)
      else view.setUint16(offset, n, true)
    }
    return new Uint8Array(view.buffer)
  }
  function zip(files) {
    Slice.validate(files)
    const entries = [],
      directory = []
    let offset = 0
    for (const f of files) {
      const name = encoder.encode(f.path),
        bytes = encoder.encode(f.text)
      const fields = [
        [4, 20],
        [6, 2048],
        [12, 33],
        [14, crc(bytes), 4],
        [18, bytes.length, 4],
        [22, bytes.length, 4],
        [26, name.length],
      ]
      entries.push(header(30, [[0, 0x04034b50, 4], ...fields]), name, bytes)
      directory.push(
        header(46, [
          [0, 0x02014b50, 4],
          [4, 20],
          ...fields.map(([pos, n, b]) => [pos + 2, n, b]),
          [42, offset, 4],
        ]),
        name
      )
      offset += 30 + name.length + bytes.length
    }
    const size = directory.reduce((sum, b) => sum + b.length, 0)
    const end = header(22, [
      [0, 0x06054b50, 4],
      [8, files.length],
      [10, files.length],
      [12, size, 4],
      [16, offset, 4],
    ])
    return Buffer.concat([...entries, ...directory, end])
  }
  function extract(buf) {
    if (buf.length > 25e6) throw Error('limits')
    const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
    const u16 = (i) => view.getUint16(i, true),
      u32 = (i) => view.getUint32(i, true)
    let end = buf.length - 22
    while (end >= Math.max(0, buf.length - 65557) && u32(end) !== 0x06054b50) end--
    if (end < 0 || u32(end) !== 0x06054b50 || u16(end + 10) > 12000) throw Error('invalidFile')
    let pos = u32(end + 16),
      total = 0,
      skipped = 0
    const files = []
    for (let i = 0; i < u16(end + 10); i++) {
      if (u32(pos) !== 0x02014b50) throw Error('invalidFile')
      const at = u32(pos + 42),
        packed = u32(pos + 20),
        length = u32(pos + 24),
        method = u16(pos + 10)
      const checksum = u32(pos + 16),
        flags = u16(pos + 8)
      const path = decoder.decode(buf.slice(pos + 46, pos + 46 + u16(pos + 28)))
      pos += 46 + u16(pos + 28) + u16(pos + 30) + u16(pos + 32)
      if (path.endsWith('/')) continue
      if (
        !Slice.validPath(path) ||
        length > Slice.MAX_FILE * 4 ||
        flags & 1 ||
        ![0, 8].includes(method)
      ) {
        skipped++
        continue
      }
      total += length
      if (total > 5e6 || files.length >= Slice.MAX_FILES) throw Error('limits')
      if (u32(at) !== 0x04034b50) throw Error('invalidFile')
      const start = at + 30 + u16(at + 26) + u16(at + 28)
      const raw = buf.subarray(start, start + packed)
      const bytes = method === 8 ? inflateRawSync(raw, { maxOutputLength: length || 1 }) : raw
      if (bytes.length !== length || crc(bytes) !== checksum) throw Error('invalidFile')
      let text
      try {
        text = decoder.decode(bytes)
      } catch {
        skipped++
        continue
      }
      if (text.includes('\0') || text.length > Slice.MAX_FILE) {
        skipped++
        continue
      }
      files.push({ path, text: Slice.clean(text) })
    }
    Slice.validate(files)
    return { files, skipped }
  }
  return { extract, zip }
})()
module.exports = Archive
