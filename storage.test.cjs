'use strict'
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const assert = require('node:assert/strict')
const test = require('node:test')
const script = fs.readFileSync(path.join(__dirname, 'storage.js'), 'utf8')
function openDemo(values = new Map(), deny = false) {
  const notices = []
  const context = vm.createContext({
    structuredClone,
    DOMException,
    window: { addEventListener() {} },
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem(key, value) {
        if (deny) throw Error('full')
        values.set(key, value)
      }
    },
    toast: (message) => notices.push(message),
    render() {},
    closeModal() {}
  })
  const run = (source) => vm.runInContext(source, context)
  run(script)
  run(
    "const KEY='demo';const seed={orders:[],tasks:[],stock:[{id:'FG01',name:'Sabun',qty:42,unit:'pcs',category:'Produk Jadi',min:50,moves:[]}],team:[],leave:[],feedback:[]};let state=loadDemoState(seed,KEY);"
  )
  return { run, notices, values }
}
test('membuka dashboard dengan seed tidak menulis data', () => {
  const app = openDemo()
  assert.equal(app.values.size, 0)
  assert.equal(app.run('state.stock[0].qty'), 42)
})
test('saldo, riwayat dan aktivitas ikut tersimpan ketika halaman dibuka ulang', () => {
  const app = openDemo()
  app.run(
    'state.stock[0].qty=43;state.stock[0].moves.push({qty:1});saveDemoState()'
  )
  const reopened = openDemo(app.values)
  assert.equal(reopened.run('state.stock[0].qty'), 43)
  assert.equal(reopened.run('state.stock[0].moves.length'), 1)
  assert.match(reopened.run('state.activity[0].text'), /43 pcs/)
})
test('gagal simpan mengembalikan saldo dan riwayat, lalu menampilkan pesan', () => {
  const app = openDemo(new Map(), true)
  assert.throws(() =>
    app.run(
      'state.stock[0].qty=41;state.stock[0].moves.push({qty:1});saveDemoState()'
    )
  )
  assert.equal(app.run('state.stock[0].qty'), 42)
  assert.equal(app.run('state.stock[0].moves.length'), 0)
  assert.match(app.notices.at(-1), /gagal/)
})
test('tab tertinggal membaca saldo terbaru saat gagal menyimpan', () => {
  const first = openDemo(),
    second = openDemo(first.values)
  first.run('state.stock[0].qty=43;saveDemoState()')
  assert.throws(() => second.run('state.stock[0].qty=41;saveDemoState()'))
  assert.equal(second.run('state.stock[0].qty'), 43)
  assert.equal(openDemo(first.values).run('state.stock[0].qty'), 43)
})
test('data yang tidak dapat dibaca memberi peringatan dan memakai seed', () => {
  const app = openDemo(new Map([['demo', 'not-json']]))
  assert.equal(app.run('state.stock[0].qty'), 42)
  assert.match(app.run('startupNotice'), /tidak dapat dibaca/)
})
