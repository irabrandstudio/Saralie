'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { hashPassword } = require('./auth-db.cjs')
const { createServer, MODULES } = require('./auth-server.cjs')

const origin = 'https://saralie.test'

async function fixture(t, options = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'saralie-auth-'))
  for (const [name, body] of Object.entries({
    'auth.html': '<!doctype html><title>auth</title>',
    'auth-ui.js': '/* auth ui */',
    'auth.css': '/* auth css */',
    'index.html': '<!doctype html><title>workspace</title>',
    'base.css': 'body{}',
    'fonts.css': '/* fonts */',
    'shell.js': '/* app */',
    'seed.js': 'window.RAW_SECRET = true'
  })) await fs.writeFile(path.join(dir, name), body)

  const adminHash = await hashPassword('Fictional-admin-password-99')
  const calls = []
  const server = createServer({
    dataDir: path.join(dir, 'data'),
    rootDir: dir,
    origin,
    adminEmail: 'admin@saralie.test',
    adminHash,
    secureCookie: true,
    now: options.now,
    handleWorkspace: async (req, res, url, user, db) => {
      calls.push({ method: req.method, pathname: url.pathname, user, db: typeof db.prepare })
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: true, for: user.email }))
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => {
    await new Promise((resolve) => { server.closeAllConnections(); server.close(resolve) })
    await fs.rm(dir, { recursive: true, force: true })
  })
  const base = `http://127.0.0.1:${server.address().port}`
  async function request(route, { method = 'GET', body, cookie, headers = {} } = {}) {
    const response = await fetch(base + route, {
      method,
      redirect: 'manual',
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json', Origin: origin }),
        ...(cookie ? { Cookie: cookie } : {}),
        ...headers
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    })
    const text = await response.text()
    let json
    try { json = JSON.parse(text) } catch { json = null }
    return { response, text, json }
  }
  async function login(email = 'admin@saralie.test', password = 'Fictional-admin-password-99') {
    const result = await request('/api/login', { method: 'POST', body: { email, password } })
    return { ...result, cookie: result.response.headers.get('set-cookie')?.split(';')[0] }
  }
  return { dir, base, calls, request, login }
}

test('anonymous users are redirected to login and cannot read workspace assets or seed data', async (t) => {
  const app = await fixture(t)
  const page = await app.request('/')
  assert.equal(page.response.status, 302)
  assert.equal(page.response.headers.get('location'), '/login')
  assert.equal((await app.request('/shell.js')).response.status, 401)
  assert.equal((await app.request('/seed.js')).response.status, 401)
})

test('login returns a strict secure cookie and /api/me reflects only active grants', async (t) => {
  const app = await fixture(t)
  const auth = await app.login()
  assert.equal(auth.response.status, 200)
  assert.match(auth.response.headers.get('set-cookie'), /HttpOnly/)
  assert.match(auth.response.headers.get('set-cookie'), /SameSite=Strict/)
  assert.match(auth.response.headers.get('set-cookie'), /Secure/)
  assert.deepEqual(auth.json.user.modules, MODULES)
  const me = await app.request('/api/me', { cookie: auth.cookie })
  assert.deepEqual(me.json, { id: '1', email: 'admin@saralie.test', admin: true, modules: MODULES })
})

test('staff invitation is single-use, expires within 24 hours, and grants exact modules', async (t) => {
  const app = await fixture(t)
  let admin = await app.login()
  const invited = await app.request('/api/users', {
    method: 'POST', cookie: admin.cookie, body: { email: 'staff@saralie.test', modules: ['Order', 'Tugas'] }
  })
  assert.equal(invited.response.status, 201)
  assert.equal(typeof invited.json.token, 'string')
  const activated = await app.request('/api/activate', {
    method: 'POST', body: { token: invited.json.token, password: 'Fictional-staff-password-99' }
  })
  assert.equal(activated.response.status, 200)
  assert.match(activated.response.headers.get('set-cookie'), /HttpOnly/)
  assert.equal((await app.request('/api/activate', {
    method: 'POST', body: { token: invited.json.token, password: 'Another-password-99' }
  })).response.status, 400)
  const login = await app.login('staff@saralie.test', 'Fictional-staff-password-99')
  assert.equal(login.response.status, 200)
  assert.deepEqual(login.json.user.modules, ['Order', 'Tugas'])
})

test('invalid grants and cross-origin mutations are rejected', async (t) => {
  const app = await fixture(t)
  const admin = await app.login()
  const badGrant = await app.request('/api/users', {
    method: 'POST', cookie: admin.cookie, body: { email: 'bad@saralie.test', modules: ['Root'] }
  })
  assert.equal(badGrant.response.status, 400)
  const crossOrigin = await app.request('/api/logout', {
    method: 'POST', cookie: admin.cookie, body: {}, headers: { Origin: 'https://evil.test' }
  })
  assert.equal(crossOrigin.response.status, 403)
})

test('disable revokes sessions immediately; reset token is one-use', async (t) => {
  const app = await fixture(t)
  const admin = await app.login()
  const invited = await app.request('/api/users', {
    method: 'POST', cookie: admin.cookie, body: { email: 'staff@saralie.test', modules: ['Stok'] }
  })
  await app.request('/api/activate', { method: 'POST', body: { token: invited.json.token, password: 'Fictional-staff-password-99' } })
  const staff = await app.login('staff@saralie.test', 'Fictional-staff-password-99')
  const users = await app.request('/api/users', { cookie: admin.cookie })
  const staffId = users.json.users.find((user) => user.email === 'staff@saralie.test').id
  assert.equal((await app.request(`/api/users/${staffId}`, {
    method: 'PATCH', cookie: admin.cookie, body: { active: false }
  })).response.status, 200)
  assert.equal((await app.request('/api/me', { cookie: staff.cookie })).response.status, 401)
  const reset = await app.request(`/api/users/${staffId}/reset`, { method: 'POST', cookie: admin.cookie, body: {} })
  assert.equal(reset.response.status, 201)
  assert.equal((await app.request('/api/activate', {
    method: 'POST', body: { token: reset.json.token, password: 'Fictional-new-password-99' }
  })).response.status, 200)
  assert.equal((await app.request('/api/activate', {
    method: 'POST', body: { token: reset.json.token, password: 'Fictional-new-password-98' }
  })).response.status, 400)
  const afterReset = await app.request('/api/users', { cookie: admin.cookie })
  assert.equal(afterReset.json.users.find((user) => user.id === staffId).active, false)
  assert.equal((await app.login('staff@saralie.test', 'Fictional-new-password-99')).response.status, 401)
})

test('expired invite can be reissued only for an unactivated account', async (t) => {
  let time = 1_800_000_000_000
  const app = await fixture(t, { now: () => time })
  let admin = await app.login()
  const invite = async () => app.request('/api/users', {
    method: 'POST', cookie: admin.cookie, body: { email: 'pending@saralie.test', modules: ['Feedback'] }
  })
  const first = await invite()
  time += 24 * 60 * 60 * 1000 + 1
  assert.equal((await app.request('/api/activate', {
    method: 'POST', body: { token: first.json.token, password: 'Fictional-pending-password' }
  })).response.status, 400)
  admin = await app.login()
  const second = await invite()
  assert.equal(second.response.status, 201)
  assert.equal((await app.request('/api/activate', {
    method: 'POST', body: { token: first.json.token, password: 'Fictional-pending-password' }
  })).response.status, 400)
  assert.equal((await app.request('/api/activate', {
    method: 'POST', body: { token: second.json.token, password: 'Fictional-pending-password' }
  })).response.status, 200)
})

test('disabling a never-activated account revokes its invite; only an admin can reissue it', async (t) => {
  const app = await fixture(t)
  const admin = await app.login()
  const first = await app.request('/api/users', {
    method: 'POST', cookie: admin.cookie, body: { email: 'pending@saralie.test', modules: ['Stok'] }
  })
  const rows = await app.request('/api/users', { cookie: admin.cookie })
  const userId = rows.json.users.find((user) => user.email === 'pending@saralie.test').id
  assert.equal((await app.request(`/api/users/${userId}`, {
    method: 'PATCH', cookie: admin.cookie, body: { active: false }
  })).response.status, 200)
  assert.equal((await app.request('/api/activate', {
    method: 'POST', body: { token: first.json.token, password: 'Fictional-pending-password' }
  })).response.status, 400)
  assert.equal((await app.request('/api/users', {
    method: 'POST', cookie: admin.cookie, body: { email: 'pending@saralie.test', modules: ['Stok'] }
  })).response.status, 201)
})

test('logout revokes its session; workspace is delegated and raw seed never served', async (t) => {
  const app = await fixture(t)
  const admin = await app.login()
  const workspace = await app.request('/api/workspace', { cookie: admin.cookie })
  assert.equal(workspace.response.status, 200)
  assert.deepEqual(app.calls.at(-1), { method: 'GET', pathname: '/api/workspace', user: { id: '1', email: 'admin@saralie.test', admin: true, modules: MODULES }, db: 'function' })
  assert.equal((await app.request('/seed.js', { cookie: admin.cookie })).json.ok, true)
  assert.doesNotMatch((await app.request('/index.html', { cookie: admin.cookie })).text, /RAW_SECRET/)
  assert.equal((await app.request('/api/logout', { method: 'POST', cookie: admin.cookie, body: {} })).response.status, 204)
  assert.equal((await app.request('/api/me', { cookie: admin.cookie })).response.status, 401)
})

test('rate limits repeated failed sign-ins', async (t) => {
  const app = await fixture(t)
  let last
  for (let i = 0; i < 8; i++) last = await app.request('/api/login', { method: 'POST', body: { email: 'admin@saralie.test', password: 'wrong' } })
  assert.equal(last.response.status, 429)
})

test('admin dapat membatalkan undangan staf sebelum dipakai', async t => {
  const app = await fixture(t)
  const owner = await app.login()
  const email = 'pending-invite@example.invalid'
  const created = await app.request('/api/users', {method:'POST',cookie:owner.cookie,body:{email,modules:['Stok']}})
  const list = await app.request('/api/users', {cookie:owner.cookie})
  const user = list.json.users.find(u=>u.email===email)
  assert.equal(user.pending,true)
  assert.equal((await app.request('/api/users/'+user.id,{method:'PATCH',cookie:owner.cookie,body:{active:false}})).response.status,200)
  assert.equal((await app.request('/api/activate',{method:'POST',body:{token:created.json.token,password:'Synthetic-Password-Only'}})).response.status,400)
})
