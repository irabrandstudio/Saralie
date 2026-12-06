'use strict'
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const assert = require('node:assert/strict')
const test = require('node:test')

const source = fs.readFileSync(path.join(__dirname, 'storage.js'), 'utf8')

function app() {
  const serverState = {
    orders: [], tasks: [], stock: [{ id: 'S1', name: 'Bahan demo', qty: 5, min: 2, unit: 'kg', category: 'Bahan', moves: [] }],
    team: [], leave: [], feedback: [], testimonials: [], partnerships: [],
    purchaseOrders: [], suppliers: [], updatedAt: '2026-12-06T00:00:00Z', activity: []
  }
  const requests = []
  let version = 4
  class XMLHttpRequest {
    open(method, url, async) { this.method = method; this.url = url; this.async = async }
    setRequestHeader() {}
    send(body) {
      requests.push({ method: this.method, url: this.url, async: this.async, body })
      if (this.method === 'GET') {
        this.status = 200
        this.responseText = JSON.stringify({ state: serverState, version })
      } else {
        const payload = JSON.parse(body)
        assert.equal(payload.version, version)
        Object.assign(serverState, payload.state)
        this.status = 200
        this.responseText = JSON.stringify({ version: ++version })
      }
    }
  }
  const window = { SARALIE_ACCESS: { id: 'staff-1', email: 'staff@example.test', admin: false, modules: ['Stok'] }, addEventListener() {} }
  const context = vm.createContext({ window, XMLHttpRequest, structuredClone, DOMException, Date, JSON, Map, Object, Array, Number, String, Error, render() {}, closeModal() {}, toast() {}, localStorage: { getItem() { throw Error('localStorage must not be read') }, setItem() { throw Error('localStorage must not be written') } } })
  vm.runInContext(source, context)
  vm.runInContext("const KEY='ignored';const seed={orders:[{id:'fixture-order'}],stock:[{id:'fixture-stock'}]};let state=loadDemoState(seed,KEY);", context)
  return { context, requests, serverState }
}

test('produksi membaca workspace dari server dan tidak memakai fixture atau localStorage', () => {
  const value = app()
  assert.deepEqual(value.requests.map((r) => [r.method, r.url, r.async]), [['GET', '/api/workspace', false]])
  assert.equal(vm.runInContext('state.stock[0].id', value.context), 'S1')
  assert.equal(vm.runInContext('state.orders.length', value.context), 0)
})

test('penyimpanan produksi mengirim versi dan state lewat PUT workspace', () => {
  const value = app()
  vm.runInContext('state.stock[0].qty=6;saveDemoState()', value.context)
  const request = value.requests[1]
  assert.equal(request.method, 'PUT')
  assert.equal(request.url, '/api/workspace')
  assert.equal(request.async, false)
  assert.equal(JSON.parse(request.body).version, 4)
  assert.equal(JSON.parse(request.body).state.stock[0].qty, 6)
})
