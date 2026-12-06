'use strict'
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const assert = require('node:assert/strict')
const test = require('node:test')

const source = fs.readFileSync(path.join(__dirname, 'storage.js'), 'utf8')

function api(access) {
  const window = { SARALIE_ACCESS: access, addEventListener() {} }
  const context = vm.createContext({ window, location: { reload() {} }, localStorage: { getItem() {}, setItem() {} }, XMLHttpRequest: class {}, structuredClone })
  vm.runInContext(source, context)
  return window.SaralieAccess
}

test('dashboard selalu tersedia dan modul staf dibatasi tepat pada daftar grant', () => {
  const client = api({ id: 'staff-7', email: 'staff@example.test', admin: false, modules: ['Order', 'Stok'] })
  assert.equal(client.can('Dashboard'), true)
  assert.equal(client.can('Order'), true)
  assert.equal(client.can('Tim'), false)
  assert.deepEqual(Array.from(client.visibleModules([['Dashboard'], ['Order'], ['Tim']]), row => row[0]), ['Dashboard', 'Order'])
})

test('admin boleh membuka modul apa pun dan akses tanpa modul tidak diberi akses implisit', () => {
  assert.equal(api({ id: 'admin-1', admin: true, modules: [] }).can('Feedback'), true)
  const staff = api({ id: 'staff-8', admin: false, modules: [] })
  assert.equal(staff.can('Dashboard'), true)
  assert.equal(staff.can('Omzet'), false)
})

test('mode tanpa injeksi akses mempertahankan semua modul untuk localhost', () => {
  const client = api(undefined)
  assert.equal(client.production(), false)
  assert.equal(client.can('Tim'), true)
})

test('logout mengirim POST JSON kosong ke endpoint sesi', () => {
  const calls = []
  class XMLHttpRequest {
    open(...args) { calls.push(['open', ...args]) }
    setRequestHeader(...args) { calls.push(['header', ...args]) }
    send(...args) { calls.push(['send', ...args]) }
  }
  const window = { SARALIE_ACCESS: { id: 'a', modules: [], admin: false }, addEventListener() {} }
  const context = vm.createContext({ window, location: { reload() { calls.push(['reload']) } }, XMLHttpRequest, structuredClone })
  vm.runInContext(source, context)
  window.SaralieAccess.logout()
  assert.deepEqual(calls, [['open', 'POST', '/api/logout', false], ['header', 'Content-Type', 'application/json'], ['send', '{}'], ['reload']])
})
