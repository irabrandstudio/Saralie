'use strict'

const http = require('node:http')
const fs = require('node:fs/promises')
const path = require('node:path')
const host = '127.0.0.1'
const port = Number(process.env.SARALIE_PORT || 8770)
const publicFiles = [
  'index.html',
  'base.css',
  'theme.css',
  'workspace.css',
  'fonts.css',
  'design.css',
  'seed.js',
  'core.js',
  'storage.js',
  'workspace.js',
  'operations.js',
  'procurement.js',
  'procurement-ui.js',
  'sales-channels.js',
  'partnerships.js',
  'applicants.js',
  'feedback.js',
  'shell.js'
]
const type = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript'
}
const policy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data:",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'"
].join('; ')

async function start() {
  // Serve one complete local build. No request can select a disk path.
  const files = new Map()
  for (const name of publicFiles) {
    const filename = path.join(__dirname, name)
    if (path.relative(filename, await fs.realpath(filename)))
      throw Error('Jalur berkas tidak sesuai: ' + name)
    files.set('/' + name, await fs.readFile(filename))
  }
  const server = http.createServer((request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('Referrer-Policy', 'no-referrer')
    response.setHeader('Cache-Control', 'no-store')
    function finish(status, message) {
      response.writeHead(status)
      response.end(message)
    }
    if (
      ![host + ':' + port, 'localhost:' + port].includes(request.headers.host)
    )
      return finish(403, 'Host lokal diperlukan.')
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.setHeader('Allow', 'GET, HEAD')
      return finish(405, 'Metode tidak tersedia.')
    }
    let name
    try {
      name = new URL(request.url, 'http://' + host).pathname
    } catch {
      return finish(400, 'Alamat tidak valid.')
    }
    if (name === '/favicon.ico') return finish(204)
    if (name === '/') name = '/index.html'
    const bytes = files.get(name)
    if (!bytes) return finish(404, 'Berkas tidak ditemukan.')
    if (name === '/index.html')
      response.setHeader('Content-Security-Policy', policy)
    response.writeHead(200, {
      'Content-Type': type[path.extname(name)] + '; charset=utf-8',
      'Content-Length': bytes.length
    })
    response.end(request.method === 'HEAD' ? undefined : bytes)
  })
  server.on('error', (error) => {
    console.error(
      error.code === 'EADDRINUSE'
        ? 'Port ' + port + ' sedang digunakan. Periksa server yang berjalan.'
        : error.message
    )
    process.exitCode = 1
  })
  server.listen(port, host, () =>
    console.log('SARALIE tersedia di http://' + host + ':' + port + '/')
  )
}
start().catch((error) => {
  console.error('Aplikasi gagal dimuat. ' + error.message)
  process.exitCode = 1
})
