'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const P = require('./procurement')
const S = require('./sales-channels')
function demo() {
  const ctx = vm.createContext({
    structuredClone,
    window: {},
    document: { addEventListener() {} }
  })
  for (const file of ['seed.js', 'operations.js']) {
    if (file === 'operations.js')
      vm.runInContext(
        'var ordersPage,tasksPage,stockPage,newOrder,newTask,stockMove',
        ctx
      )
    vm.runInContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), ctx)
  }
  const model = vm.runInContext('structuredClone(seed)', ctx)
  P.defaults(model)
  return { model, item: model.stock[0], api: ctx.window.SaralieOperations }
}
test('minimum gudang dan pemicu 25% independen, hanya satu PO per produk', () => {
  const { model, item } = demo()
  assert.equal(item.qty, 42)
  assert.equal(item.min, 50)
  assert.equal(P.reconcile(model).length, 0)
  item.qty = 40
  assert.equal(P.reconcile(model).length, 0)
  item.qty = 39
  assert.equal(P.reconcile(model).length, 1)
  const po = model.purchaseOrders[0]
  assert.equal(po.qty, 121)
  assert.equal(po.supplierName, 'Maklon Sabun Demo')
  assert.equal(P.reconcile(model).length, 0)
  item.qty = 38
  P.reconcile(model)
  assert.equal(po.qty, 122)
  assert.equal(model.purchaseOrders.length, 1)
  item.qty = 40
  P.reconcile(model)
  assert.equal(po.status, 'Ditutup otomatis')
})
test('konfirmasi membekukan jumlah; penerimaan penuh sekali saja', () => {
  const { model, item, api } = demo()
  item.qty = 39
  P.reconcile(model)
  const po = model.purchaseOrders[0]
  P.advance(model, po.id, 'confirm', api.applyStockMovement)
  item.qty = 38
  P.reconcile(model)
  assert.equal(po.qty, 121)
  const n = item.moves.length
  P.advance(model, po.id, 'receive', api.applyStockMovement)
  assert.equal(item.qty, 159)
  assert.equal(item.moves.length, n + 1)
  assert.throws(() =>
    P.advance(model, po.id, 'receive', api.applyStockMovement)
  )
  assert.equal(model.purchaseOrders.length, 1)
})
test('minimum kg pecahan, target manual dan target berbasis penjualan, kontrol pemasok', () => {
  const { model, item } = demo()
  assert.equal(P.sales(model, item, '2026-12-06'), 220)
  assert.throws(() =>
    P.saveRule(model, item.id, {
      min: 50,
      salesTarget: 100,
      supplierId: 'SUP-02'
    })
  )
  P.saveRule(model, item.id, {
    min: 250,
    salesTarget: 220,
    supplierId: 'SUP-01'
  })
  P.reconcile(model)
  assert.equal(model.purchaseOrders[0].qty, 208)
  const raw = model.stock.find((s) => s.unit === 'kg')
  P.saveRule(model, raw.id, { min: 9.125, supplierId: 'SUP-02' })
  assert.equal(raw.min, 9.125)
  assert.throws(() =>
    P.saveRule(model, raw.id, { min: 9.1234, supplierId: 'SUP-02' })
  )
  assert.throws(() =>
    P.saveSupplier(model, 'SUP-01', {
      name: 'Pabrik Contoh',
      kind: 'Kemasan',
      days: 1
    })
  )
})
test('omzet per kanal hanya order selesai; periode dan pemisahan PO maklon', () => {
  const { model } = demo()
  const values = Object.fromEntries(
    S.summarize(model.orders).map((g) => [g.name, g.revenue])
  )
  assert.deepEqual(values, {
    'Offline / langsung': 2100000,
    WhatsApp: 1320000,
    Facebook: 660000,
    Instagram: 396000,
    TikTok: 235000
  })
  assert.equal(
    S.summarize(model.orders, '2026-12-06', '2026-12-06')[0].revenue,
    0
  )
  assert.equal(S.channel('wa'), 'WhatsApp')
})
test('impor CSV idempoten dan atomik, kanal lain dan nomor per kanal diterima', () => {
  const { model, api } = demo()
  const first = 'Telegram,PO1,2026-12-06,Selesai,"Sabun, demo",2,98000,Customer'
  const csv = S.header + '\n' + first
  const { fresh } = S.prepareImport(model.orders, csv, api.nextOrderId)
  assert.equal(fresh.length, 1)
  assert.equal(fresh[0].product, 'Sabun, demo')
  const orders = [...model.orders, ...fresh]
  assert.equal(S.prepareImport(orders, csv, api.nextOrderId).skipped, 1)
  assert.throws(() =>
    S.prepareImport(orders, csv.replace('98000', '98001'), api.nextOrderId)
  )
  assert.throws(() =>
    S.prepareImport(model.orders, csv + '\ninvalid', api.nextOrderId)
  )
  assert.equal(model.orders.length, 12)
  assert.throws(() => S.tag(orders, '', 'telegram', 'po1'))
  assert.equal(S.tag(orders, '', 'Instagram', 'po1').poReference, 'po1')
})
