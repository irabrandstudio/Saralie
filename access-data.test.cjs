'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { DatabaseSync } = require('node:sqlite')
const { readWorkspace, writeWorkspace } = require('./access-data.cjs')
const stock = {id:'a',admin:false,modules:['Stok']}
const admin = {id:'owner',admin:true,modules:[]}
test('data mengikuti akses terkini dan terpisah antar akun', () => {
  const db = new DatabaseSync(':memory:')
  const {state,version} = readWorkspace(db,stock)
  assert.ok(state.stock.length)
  for (const k of ['orders','team','leave','feedback','activity','suppliers','purchaseOrders','partnerships']) assert.deepEqual(state[k],[])
  state.stock[0].qty = 947
  writeWorkspace(db,stock,{state,version})
  assert.equal(readWorkspace(db,stock).state.stock[0].qty,947)
  assert.notEqual(readWorkspace(db,admin).state.stock[0].qty,947)
  assert.deepEqual(readWorkspace(db,{...stock,modules:[]}).state.stock,[])
  assert.throws(()=>writeWorkspace(db,stock,{state,version}),e=>e.status===409)
  const denied = readWorkspace(db,stock)
  denied.state.team = [{id:'employee'}]
  assert.throws(()=>writeWorkspace(db,stock,denied),e=>e.status===403)
  db.close()
})
test('laporan omzet dapat membaca nilai tanpa kolom pribadi milik pesanan', () => {
 const db = new DatabaseSync(':memory:')
 const user = {id:'b',admin:false,modules:['Omzet']}
 const snapshot=readWorkspace(db,user)
 assert.ok(snapshot.state.orders[0].total>0)
 assert.equal(snapshot.state.orders[0].buyer,'')
 snapshot.state.orders[0].status='Dibatalkan'
 assert.throws(()=>writeWorkspace(db,user,snapshot),e=>e.status===403)
 db.close()
})
