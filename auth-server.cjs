'use strict'

const http = require('node:http')
const fs = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')
const { createAuthDb, hashPassword, verifyPassword, normalizeEmail, isEmail, MODULE_LABELS } = require('./auth-db.cjs')

const MODULES = MODULE_LABELS
const SESSION_TTL_MS = 12 * 60 * 60 * 1000
const INVITE_TTL_MS = 24 * 60 * 60 * 1000
const RATE_WINDOW_MS = 15 * 60 * 1000
const RATE_LIMIT = 7
const ASSETS = new Map([
  ['/base.css', ['base.css', 'text/css']], ['/workspace.css', ['workspace.css', 'text/css']],
  ['/theme.css', ['theme.css', 'text/css']], ['/fonts.css', ['fonts.css', 'text/css']],
  ['/design.css', ['design.css', 'text/css']], ['/procurement.js', ['procurement.js', 'text/javascript']],
  ['/storage.js', ['storage.js', 'text/javascript']], ['/core.js', ['core.js', 'text/javascript']],
  ['/workspace.js', ['workspace.js', 'text/javascript']], ['/operations.js', ['operations.js', 'text/javascript']],
  ['/feedback.js', ['feedback.js', 'text/javascript']], ['/procurement-ui.js', ['procurement-ui.js', 'text/javascript']],
  ['/sales-channels.js', ['sales-channels.js', 'text/javascript']], ['/partnerships.js', ['partnerships.js', 'text/javascript']],
  ['/applicants.js', ['applicants.js', 'text/javascript']], ['/shell.js', ['shell.js', 'text/javascript']],
  ['/access-client.js', ['access-client.js', 'text/javascript']]
])

const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:", "img-src 'self' data:", "connect-src 'self'",
  "object-src 'none'", "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'"
].join('; ')
const FONT_FILES = new Set(['afacad-flux-latin.woff2', 'instrument-sans-latin.woff2', 'source-code-pro-latin.woff2', 'material-symbols.ttf'])

function json(res, status, value, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers })
  res.end(value === null ? undefined : JSON.stringify(value))
}

function cookieValue(header, name) {
  for (const part of (header || '').split(';')) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) return value.join('=')
  }
  return ''
}

function token() { return crypto.randomBytes(32).toString('base64url') }
function digest(value) { return crypto.createHash('sha256').update(value).digest('hex') }
function validPassword(value) {
  return typeof value === 'string' && value.length >= 12 && Buffer.byteLength(value) <= 1024
}

function createServer(options = {}) {
  const originUrl = new URL(options.origin || process.env.SARALIE_ORIGIN || '')
  if (!['https:', 'http:'].includes(originUrl.protocol) || originUrl.username || originUrl.password || originUrl.pathname !== '/' || originUrl.search || originUrl.hash)
    throw new TypeError('SARALIE_ORIGIN harus origin lengkap tanpa path.')
  const publicOrigin = originUrl.origin
  const dataDir = options.dataDir || process.env.SARALIE_DATA_DIR
  const db = options.db || createAuthDb({ dataDir, adminEmail: options.adminEmail ?? process.env.SARALIE_ADMIN_EMAIL, adminHash: options.adminHash ?? process.env.SARALIE_ADMIN_HASH, now: options.now })
  const rootDir = path.resolve(options.rootDir || __dirname)
  const now = options.now || Date.now
  const limiter = new Map()
  const fakeHash = hashPassword('unknown-account-placeholder-password')
  const cookieName = '__Host-saralie_session'
  const proxyMode = options.trustProxy === true || (options.trustProxy !== false && (options.host || process.env.SARALIE_HOST) === '0.0.0.0')
  function clientIp(req) {
    if (proxyMode && typeof req.headers['x-forwarded-for'] === 'string') {
      const forwarded = req.headers['x-forwarded-for'].split(',').map((value) => value.trim()).filter(Boolean)
      if (forwarded.length) return forwarded[forwarded.length - 1]
    }
    return req.socket.remoteAddress || 'unknown'
  }

  function clearCookie() {
    return `${cookieName}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`
  }
  function sessionCookie(raw) {
    return `${cookieName}=${raw}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_TTL_MS / 1000}`
  }
  function issueSession(userId) {
    const raw = token()
    db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)')
      .run(digest(raw), userId, now() + SESSION_TTL_MS, now())
    return sessionCookie(raw)
  }
  function listModules(userId, admin) {
    return admin ? [...MODULES] : db.prepare('SELECT module FROM grants WHERE user_id=? ORDER BY rowid').all(userId).map((row) => row.module)
  }
  function publicUser(row) {
    return { id: String(row.id), email: row.email, admin: row.admin === 1, modules: listModules(row.id, row.admin === 1) }
  }
  function rateCheck(keys) {
    const timestamp = now()
    for (const key of keys) {
      const entry = limiter.get(key)
      if (entry && entry.until > timestamp && entry.count >= RATE_LIMIT)
        return Math.max(1, Math.ceil((entry.until - timestamp) / 1000))
    }
    for (const key of keys) {
      const entry = limiter.get(key)
      if (!entry || entry.until <= timestamp) limiter.set(key, { count: 1, until: timestamp + RATE_WINDOW_MS })
      else entry.count++
    }
    if (limiter.size > 5000) for (const [key, entry] of limiter) if (entry.until <= timestamp) limiter.delete(key)
    return 0
  }
  function clearRate(keys) { for (const key of keys) limiter.delete(key) }
  async function readBody(req) {
    let size = 0
    const chunks = []
    for await (const chunk of req) {
      size += chunk.length
      if (size > 8192) throw Object.assign(new Error('Payload terlalu besar.'), { status: 413 })
      chunks.push(chunk)
    }
    try {
      const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      if (!value || Array.isArray(value) || typeof value !== 'object') throw Error()
      return value
    } catch {
      throw Object.assign(new Error('JSON tidak valid.'), { status: 400 })
    }
  }
  async function readWorkspaceBody(req) {
    let size = 0
    const chunks = []
    for await (const chunk of req) {
      size += chunk.length
      if (size > 4 * 1024 * 1024) throw Object.assign(new Error('Payload terlalu besar.'), { status: 413 })
      chunks.push(chunk)
    }
    try {
      const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      if (!value || Array.isArray(value) || typeof value !== 'object') throw Error()
      return value
    } catch { throw Object.assign(new Error('JSON tidak valid.'), { status: 400 }) }
  }
  function requireOrigin(req) {
    return req.headers.origin === publicOrigin && req.headers['sec-fetch-site'] !== 'cross-site'
  }
  function getUser(req) {
    const raw = cookieValue(req.headers.cookie, cookieName)
    if (!raw || raw.length > 100) return null
    const row = db.prepare(`SELECT u.id,u.email,u.admin FROM sessions s JOIN users u ON u.id=s.user_id
      WHERE s.token_hash=? AND s.expires_at>? AND u.active=1`).get(digest(raw), now())
    return row ? publicUser(row) : null
  }
  async function sendFile(res, route, fileName, contentType, headOnly = false) {
    const filename = path.join(rootDir, fileName)
    let bytes
    try {
      const real = await fs.realpath(filename)
      if (real !== filename || !real.startsWith(rootDir + path.sep)) return json(res, 404, { error: 'not_found' })
      const stat = await fs.stat(real)
      if (!stat.isFile() || stat.size > 10 * 1024 * 1024) return json(res, 404, { error: 'not_found' })
      bytes = await fs.readFile(real)
    } catch (error) {
      return json(res, error.code === 'ENOENT' ? 404 : 500, { error: error.code === 'ENOENT' ? 'not_found' : 'file_error' })
    }
    res.writeHead(200, { 'Content-Type': contentType + (contentType.startsWith('text/') ? '; charset=utf-8' : ''), 'Content-Length': bytes.length, 'Content-Security-Policy': CSP })
    res.end(headOnly ? undefined : bytes)
  }
  async function handleWorkspace(req, res, url, user) {
    let handler = options.handleWorkspace
    if (!handler) {
      try { ({ handleWorkspace: handler } = require('./access-data.cjs')) }
      catch (error) {
        if (error.code !== 'MODULE_NOT_FOUND') throw error
        return json(res, 503, { error: 'workspace_access_not_ready' })
      }
    }
    if (typeof handler !== 'function') throw new TypeError('handleWorkspace harus function.')
    await handler(req, res, url, user, db)
  }

  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Frame-Options', 'DENY')
    let url
    try { url = new URL(req.url, publicOrigin) }
    catch { return json(res, 400, { error: 'invalid_url' }) }
    const pathname = url.pathname
    const headOnly = req.method === 'HEAD'

    try {
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !requireOrigin(req))
        return json(res, 403, { error: 'origin_forbidden' })

      if (pathname === '/api/login' && req.method === 'POST') {
        const body = await readBody(req)
        const email = normalizeEmail(body.email)
        const ip = clientIp(req)
        const keys = [`login-ip:${ip}`, `login-email:${email}`]
        const retryAfter = rateCheck(keys)
        if (retryAfter) return json(res, 429, { error: 'rate_limited' }, { 'Retry-After': String(retryAfter) })
        const user = isEmail(email) ? db.prepare('SELECT id,email,password_hash,active,admin FROM users WHERE email=?').get(email) : null
        const passOk = verifyPassword(body.password, user?.password_hash || fakeHash)
        if (!user || !user.active || !user.password_hash || !passOk) return json(res, 401, { error: 'invalid_credentials' })
        clearRate(keys)
        return json(res, 200, { user: publicUser(user) }, { 'Set-Cookie': issueSession(user.id) })
      }

      if (pathname === '/api/activate' && req.method === 'POST') {
        const body = await readBody(req)
        const retryAfter = rateCheck([`activate-ip:${clientIp(req)}`])
        if (retryAfter) return json(res, 429, { error: 'rate_limited' }, { 'Retry-After': String(retryAfter) })
        if (!validPassword(body.password) || typeof body.token !== 'string' || body.token.length < 32 || body.token.length > 100)
          return json(res, 400, { error: 'invalid_activation' })
        const found = db.prepare(`SELECT i.token_hash,i.user_id,i.kind,i.expires_at,i.used_at,u.email,u.active,u.admin
          FROM invitations i JOIN users u ON u.id=i.user_id WHERE i.token_hash=?`).get(digest(body.token))
        if (!found || found.used_at || found.expires_at <= now()) return json(res, 400, { error: 'invalid_or_expired_token' })
        const passHash = hashPassword(body.password)
        db.exec('BEGIN IMMEDIATE')
        try {
          const timestamp = now()
          const result = db.prepare('UPDATE invitations SET used_at=? WHERE token_hash=? AND used_at IS NULL AND expires_at>?').run(timestamp, found.token_hash, timestamp)
          if (Number(result.changes) !== 1) { db.exec('ROLLBACK'); return json(res, 400, { error: 'invalid_or_expired_token' }) }
          db.prepare('UPDATE users SET password_hash=?,active=CASE WHEN ?=\'invite\' THEN 1 ELSE active END WHERE id=?').run(passHash, found.kind, found.user_id)
          db.prepare('DELETE FROM sessions WHERE user_id=?').run(found.user_id)
          db.exec('COMMIT')
        } catch (error) { db.exec('ROLLBACK'); throw error }
        const row = db.prepare('SELECT id,email,admin FROM users WHERE id=?').get(found.user_id)
        return json(res, 200, { user: publicUser(row) }, { 'Set-Cookie': issueSession(row.id) })
      }

      if (pathname === '/api/logout' && req.method === 'POST') {
        const raw = cookieValue(req.headers.cookie, cookieName)
        if (raw) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(raw))
        res.writeHead(204, { 'Set-Cookie': clearCookie() })
        return res.end()
      }

      if (pathname === '/api/workspace' || pathname === '/seed.js') {
        let user = getUser(req)
        if (!user) return json(res, 401, { error: 'authentication_required' })
        if (!((pathname === '/api/workspace' && ['GET', 'PUT'].includes(req.method)) || (pathname === '/seed.js' && req.method === 'GET')))
          return json(res, 405, { error: 'method_not_allowed' }, { Allow: pathname === '/seed.js' ? 'GET' : 'GET, PUT' })
        if (req.method === 'PUT') req.workspaceBody = await readWorkspaceBody(req)
        user = getUser(req)
        if (!user) return json(res, 401, { error: 'authentication_required' })
        return await handleWorkspace(req, res, url, user)
      }

      if (pathname.startsWith('/api/')) {
        const user = getUser(req)
        if (!user) return json(res, 401, { error: 'authentication_required' })
        if (pathname === '/api/me' && req.method === 'GET') return json(res, 200, user)
        if (!user.admin) return json(res, 403, { error: 'admin_required' })
        if (pathname === '/api/users' && req.method === 'GET') {
          const users = db.prepare("SELECT u.id,u.email,u.active,u.admin, EXISTS(SELECT 1 FROM invitations i WHERE i.user_id=u.id AND i.kind='invite' AND i.used_at IS NULL AND i.expires_at>?) AS pending FROM users u ORDER BY u.id").all(now()).map((row) => ({
            id: String(row.id), email: row.email, active: row.active === 1, pending: row.pending === 1, admin: row.admin === 1, modules: listModules(row.id, row.admin === 1)
          }))
          return json(res, 200, { users })
        }
        if (pathname === '/api/users' && req.method === 'POST') {
          const body = await readBody(req)
          const email = normalizeEmail(body.email)
          const modules = body.modules
          if (!isEmail(email) || !Array.isArray(modules) || modules.some((m) => !MODULES.includes(m)) || new Set(modules).size !== modules.length)
            return json(res, 400, { error: 'invalid_user_or_modules' })
          const raw = token(), timestamp = now()
          const create = () => {
            db.exec('BEGIN IMMEDIATE')
            try {
              const existing = db.prepare('SELECT id,password_hash,active,admin FROM users WHERE email=?').get(email)
              let id
              if (existing) {
                if (existing.password_hash || existing.admin) throw Object.assign(new Error('Akun sudah ada.'), { code: 'EMAIL_EXISTS' })
                id = Number(existing.id)
                db.prepare('DELETE FROM invitations WHERE user_id=?').run(id)
                db.prepare('DELETE FROM grants WHERE user_id=?').run(id)
              } else {
                const inserted = db.prepare('INSERT INTO users(email,active,admin,created_at) VALUES(?,0,0,?)').run(email, timestamp)
                id = Number(inserted.lastInsertRowid)
              }
              const grant = db.prepare('INSERT INTO grants(user_id,module) VALUES(?,?)')
              for (const module of modules) grant.run(id, module)
              db.prepare('INSERT INTO invitations(token_hash,user_id,kind,expires_at) VALUES(?,?,\'invite\',?)').run(digest(raw), id, timestamp + INVITE_TTL_MS)
              db.exec('COMMIT')
            } catch (error) { db.exec('ROLLBACK'); throw error }
          }
          try { create() } catch (error) {
            if (error.code === 'EMAIL_EXISTS' || String(error.code).startsWith('SQLITE_CONSTRAINT')) return json(res, 409, { error: 'email_already_exists' })
            throw error
          }
          return json(res, 201, { token: raw, expiresAt: new Date(timestamp + INVITE_TTL_MS).toISOString() })
        }
        const userRoute = pathname.match(/^\/api\/users\/(\d+)(?:\/(reset))?$/)
        if (userRoute && userRoute[2] === 'reset' && req.method === 'POST') {
          const target = db.prepare('SELECT id,password_hash FROM users WHERE id=?').get(userRoute[1])
          if (!target) return json(res, 404, { error: 'user_not_found' })
          if (!target.password_hash) return json(res, 409, { error: 'user_not_activated' })
          const raw = token(), expires = now() + INVITE_TTL_MS
          db.exec('BEGIN IMMEDIATE')
          try {
            db.prepare('DELETE FROM invitations WHERE user_id=?').run(target.id)
            db.prepare('INSERT INTO invitations(token_hash,user_id,kind,expires_at) VALUES(?,?,\'reset\',?)').run(digest(raw), target.id, expires)
            db.exec('COMMIT')
          } catch (error) { db.exec('ROLLBACK'); throw error }
          return json(res, 201, { token: raw, expiresAt: new Date(expires).toISOString() })
        }
        if (userRoute && !userRoute[2] && req.method === 'PATCH') {
          const body = await readBody(req)
          const keys = Object.keys(body)
          if (!keys.length || keys.some((key) => !['active', 'modules'].includes(key)) || ('active' in body && typeof body.active !== 'boolean') ||
            ('modules' in body && (!Array.isArray(body.modules) || body.modules.some((m) => !MODULES.includes(m)) || new Set(body.modules).size !== body.modules.length)))
            return json(res, 400, { error: 'invalid_user_update' })
          const target = db.prepare('SELECT id,admin,active FROM users WHERE id=?').get(userRoute[1])
          if (!target) return json(res, 404, { error: 'user_not_found' })
          if (target.admin === 1 && body.active === false && db.prepare('SELECT count(*) AS n FROM users WHERE admin=1 AND active=1').get().n <= 1)
            return json(res, 409, { error: 'last_admin_cannot_be_disabled' })
          db.exec('BEGIN IMMEDIATE')
          try {
            if ('active' in body) db.prepare('UPDATE users SET active=? WHERE id=?').run(body.active ? 1 : 0, target.id)
            if ('modules' in body && target.admin !== 1) {
              db.prepare('DELETE FROM grants WHERE user_id=?').run(target.id)
              const add = db.prepare('INSERT INTO grants(user_id,module) VALUES(?,?)')
              for (const module of body.modules) add.run(target.id, module)
            }
            if (body.active === false) {
              db.prepare('DELETE FROM sessions WHERE user_id=?').run(target.id)
              db.prepare('DELETE FROM invitations WHERE user_id=?').run(target.id)
            }
            if (body.active === false) db.prepare('DELETE FROM invitations WHERE user_id=?').run(target.id)
            db.exec('COMMIT')
          } catch (error) { db.exec('ROLLBACK'); throw error }
          const updated = db.prepare('SELECT id,email,active,admin FROM users WHERE id=?').get(target.id)
          return json(res, 200, { user: { id: String(updated.id), email: updated.email, active: updated.active === 1, admin: updated.admin === 1, modules: listModules(updated.id, updated.admin === 1) } })
        }
        return json(res, 404, { error: 'not_found' })
      }

      const publicAuth = new Map([
        ['/login', 'auth.html'], ['/activate', 'auth.html'], ['/auth-ui.js', 'auth-ui.js'], ['/auth.css', 'auth.css'], ['/fonts.css', 'fonts.css']
      ])
      if (publicAuth.has(pathname) && (req.method === 'GET' || headOnly))
        return sendFile(res, pathname, publicAuth.get(pathname), pathname.endsWith('.css') ? 'text/css' : pathname.endsWith('.js') ? 'text/javascript' : 'text/html', headOnly)
      if (pathname === '/admin' && (req.method === 'GET' || headOnly)) {
        const user = getUser(req)
        if (!user) return res.writeHead(302, { Location: '/login' }).end()
        if (!user.admin) return json(res, 403, { error: 'admin_required' })
        return sendFile(res, pathname, 'auth.html', 'text/html', headOnly)
      }
      if (pathname === '/' || pathname === '/index.html') {
        if (!['GET', 'HEAD'].includes(req.method)) return json(res, 405, { error: 'method_not_allowed' }, { Allow: 'GET, HEAD' })
        const user = getUser(req)
        if (!user) return res.writeHead(302, { Location: '/login' }).end()
        return sendFile(res, pathname, 'index.html', 'text/html', headOnly)
      }
      const asset = ASSETS.get(pathname)
      if (asset && ['GET', 'HEAD'].includes(req.method)) {
        if (!getUser(req)) return json(res, 401, { error: 'authentication_required' })
        return sendFile(res, pathname, asset[0], asset[1], headOnly)
      }
      if (pathname.startsWith('/assets/')) {
        const user = getUser(req)
        if (!user) return json(res, 401, { error: 'authentication_required' })
        const font = pathname.match(/^\/assets\/fonts\/([^/]+)$/)
        const name = font?.[1]
        if (!name || !FONT_FILES.has(name))
          return json(res, 404, { error: 'not_found' })
        return sendFile(res, pathname, path.join('assets', 'fonts', name), name.endsWith('.ttf') ? 'font/ttf' : 'font/woff2', headOnly)
      }
      if (pathname === '/contoh-po-sosial.csv') {
        const user = getUser(req)
        if (!user) return json(res, 401, { error: 'authentication_required' })
        if (!user.admin && !user.modules.includes('Omzet')) return json(res, 403, { error: 'module_forbidden' })
        if (!['GET', 'HEAD'].includes(req.method)) return json(res, 405, { error: 'method_not_allowed' }, { Allow: 'GET, HEAD' })
        return sendFile(res, pathname, 'contoh-po-sosial.csv', 'text/csv', headOnly)
      }
      if (pathname === '/favicon.ico') { res.writeHead(204).end(); return }
      return json(res, 404, { error: 'not_found' })
    } catch (error) {
      if (res.headersSent) return res.destroy()
      return json(res, error.status || 500, { error: error.status ? 'invalid_request' : 'internal_error' })
    }
  })
  server.authDb = db
  server.on('close', () => { if (!options.db) db.close() })
  return server
}

function start() {
  const major = Number(process.versions.node.split('.')[0])
  if (major < 24) throw Error('Node.js 24 atau lebih baru diperlukan.')
  const server = createServer()
  const port = Number(process.env.SARALIE_AUTH_PORT || 8771)
  const host = process.env.SARALIE_HOST || '127.0.0.1'
  server.listen(port, host, () => console.log(`SARALIE auth internal listening on ${host}:${port}`))
  return server
}

if (require.main === module) {
  try { start() } catch (error) { console.error(error.message); process.exitCode = 1 }
}

module.exports = { createServer, start, MODULES }
