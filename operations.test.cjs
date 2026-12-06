'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
function openOperations() {
  const sandbox = {
    window: {},
    document: { addEventListener() {} },
    structuredClone
  }
  const ctx = vm.createContext(sandbox)
  const read = (name) => fs.readFileSync(path.join(__dirname, name), 'utf8')
  vm.runInContext(read('seed.js'), ctx)
  vm.runInContext(
    'var ordersPage,tasksPage,stockPage,newOrder,newTask,stockMove;',
    ctx
  )
  vm.runInContext(read('operations.js'), ctx)
  return {
    api: ctx.window.SaralieOperations,
    data: vm.runInContext('structuredClone(seed)', ctx)
  }
}
const move = (
  api,
  data,
  item,
  qty,
  type = 'Keluar',
  reason = 'Pengecekan contoh'
) => api.applyStockMovement(data, { item, qty, type, reason }, '2026-12-06')
test('saldo awal dan definisi dashboard cocok dengan FRD', () => {
  const { data } = openOperations(),
    open = data.orders.filter(
      (o) => !['Selesai', 'Dibatalkan'].includes(o.status)
    )
  assert.equal(open.length, 6)
  assert.equal(open.filter((o) => o.due < '2026-12-06').length, 2)
  assert.equal(data.stock.filter((s) => s.qty < s.min).length, 4)
  assert.equal(data.feedback.filter((f) => f.status === 'Baru').length, 3)
  assert.equal(data.team.length, 10)
})
test('nomor order berikutnya unik sesudah melewati 99', () => {
  const { api } = openOperations()
  assert.equal(
    api.nextOrderId([{ id: 'SO-26100' }, { id: 'SO-26099' }]),
    'SO-26101'
  )
})
test('mutasi masuk dan keluar atomik ketika saldo tidak cukup', () => {
  const { api, data } = openOperations(),
    s = data.stock[0],
    n = s.moves.length
  assert.equal(move(api, data, s.id, '1', 'Masuk'), true)
  assert.equal(s.qty, 43)
  assert.equal(move(api, data, s.id, '999'), false)
  assert.equal(s.qty, 43)
  assert.equal(s.moves.length, n + 1)
  assert.equal(move(api, data, s.id, '0.5'), false)
  assert.equal(s.moves.length, n + 1)
})
test('saldo tepat sama dengan minimum keluar dari daftar rendah', () => {
  const { api, data } = openOperations(),
    s = data.stock[0]
  assert.equal(move(api, data, s.id, '8', 'Masuk'), true)
  assert.equal(s.qty, s.min)
  assert.equal(
    data.stock
      .filter((row) => row.qty < row.min)
      .some((row) => row.id === s.id),
    false
  )
})
test('kg menerima presisi tiga desimal, alasan kosong tidak membuat mutasi', () => {
  const { api, data } = openOperations(),
    s = data.stock.find((row) => row.id === 'RM01')
  assert.equal(move(api, data, s.id, '1.001'), true)
  assert.equal(s.qty, 7.499)
  assert.equal(move(api, data, s.id, '.1111'), false)
  assert.equal(move(api, data, s.id, '1', 'Masuk', '   '), false)
})
test('status tugas dan tahap order tetap independen dengan filter ganda', () => {
  const { api, data } = openOperations(),
    task = data.tasks[0],
    original = data.orders.find((o) => o.id === task.order).status
  assert.equal(api.setTaskStatus(data, task.id, 'Blocked'), true)
  assert.ok(
    api
      .filterTasks(data.tasks, 'Blocked', task.assignee)
      .some((row) => row.id === task.id)
  )
  assert.equal(data.orders.find((o) => o.id === task.order).status, original)
})
test('urutan stok lintas satuan memprioritaskan semua item rendah', () => {
  const { api, data } = openOperations()
  const sorted = api.sortStock(data.stock, 'Rendah dahulu')
  const low = sorted.map((row) => row.qty < row.min)
  assert.equal(low.lastIndexOf(true) < low.indexOf(false), true)
})
