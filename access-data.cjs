'use strict'

const { isDeepStrictEqual } = require('node:util')
const fixture = require('./seed.js')
const procurement = require('./procurement.js')

const grants = {
  orders: ['Order','Omzet'], tasks: ['Tugas'], stock: ['Stok','Pengadaan'],
  feedback: ['Feedback'], testimonials: ['Feedback'], team: ['Tim'], leave: ['Tim'],
  suppliers: ['Pengadaan'], purchaseOrders: ['Pengadaan'], partnerships: ['Kemitraan'],
  activities: [], activity: []
}
const allowed = (user, name) => user.admin || user.modules.includes(name)
const visible = (user, key) => user.admin || grants[key].some(name => allowed(user,name))
function failure(status, message) {
  return Object.assign(new Error(message), {status})
}
function initialState() {
  const state = structuredClone(fixture)
  state.updatedAt = '2026-12-06T02:20:00.000Z'
  state.activity = state.activities.map(row => ({text:row.text,at:state.updatedAt}))
  state.testimonials = []
  state.partnerships = [
    {id:'MIT-001',type:'Distributor',name:'Distributor Nusantara Demo',contactName:'Rina Demo',email:'distributor@example.invalid',phone:'',notes:'Mitra distribusi fiktif.',draft:null},
    {id:'MIT-002',type:'Affiliate',name:'Kreator Contoh',contactName:'Dita Demo',email:'affiliate@example.invalid',phone:'',notes:'Mitra affiliate fiktif.',draft:null}
  ]
  procurement.defaults(state)
  return state
}
function record(db, user) {
  db.exec('CREATE TABLE IF NOT EXISTS staff_workspaces (account_id TEXT PRIMARY KEY, version INTEGER NOT NULL, data TEXT NOT NULL)')
  const find = db.prepare('SELECT data,version FROM staff_workspaces WHERE account_id=?')
  let row = find.get(String(user.id))
  if (!row) {
    db.prepare('INSERT OR IGNORE INTO staff_workspaces VALUES (?,0,?)').run(String(user.id),JSON.stringify(initialState()))
    row = find.get(String(user.id))
  }
  return {state:JSON.parse(row.data),version:row.version}
}
function project(user, state) {
  const result = {updatedAt:state.updatedAt}
  for (const key of Object.keys(grants)) result[key] = visible(user,key) ? state[key] : []
  if (!allowed(user,'Order')) {
    result.orders = result.orders.map(row => ({...row,buyer:'',note:'',region:''}))
  }
  return result
}
function readWorkspace(db,user) {
  const {state,version} = record(db,user)
  return {state:project(user,state),version}
}
function validateRows(key,rows) {
  if (!Array.isArray(rows) || rows.length>20000 || rows.some(row=>!row || typeof row!=='object' || Array.isArray(row))) {
    throw failure(400,'Daftar tidak valid.')
  }
  if (['activities','activity'].includes(key)) return
  const ids = new Set()
  for (const row of rows) {
    if (typeof row.id!=='string' || !row.id || row.id.length>160 || ids.has(row.id)) throw failure(400,'ID catatan tidak valid.')
    ids.add(row.id)
    if (key==='orders' && (!Number.isSafeInteger(row.qty) || row.qty<0 || !Number.isFinite(row.total) || row.total<0 || typeof row.product!=='string')) throw failure(400,'Periksa nilai pesanan.')
    if (key==='stock' && (!Number.isFinite(row.qty) || row.qty<0 || !Number.isFinite(row.min) || row.min<0 || !Array.isArray(row.moves))) throw failure(400,'Periksa saldo stok.')
  }
}
function mergeReportOrders(before,after) {
  const rows = new Map(after.map(row=>[row.id,row]))
  for (const original of before) {
    const visibleOrder = {...original,buyer:'',note:'',region:''}
    const submitted = rows.get(original.id)
    if (!isDeepStrictEqual(visibleOrder,submitted)) throw failure(403,'Perubahan order memerlukan izin modul Order.')
    rows.set(original.id,original)
  }
  for (const row of after) {
    if (!row.id || typeof row.id!=='string') throw failure(400,'Nomor order tidak valid.')
  }
  return [...rows.values()]
}
function writeWorkspace(db,user,payload) {
  if (!payload || !payload.state || !Number.isSafeInteger(payload.version)) throw failure(400,'Data permintaan tidak valid.')
  const {state,version} = record(db,user)
  if (version!==payload.version) throw failure(409,'Data sudah berubah. Muat ulang lalu ulangi.')
  const changed = payload.state
  for (const [key,rows] of Object.entries(changed)) {
    if (key==='updatedAt') continue
    if (!Object.hasOwn(grants,key)) throw failure(400,'Kolom tidak dikenal.')
    if (!visible(user,key)) {
      // The legacy UI can append a local activity after any save. Never persist it for a limited account.
      if (key==='activity' || key==='activities') continue
      if (!Array.isArray(rows) || rows.length) throw failure(403,'Modul ini tidak diizinkan.')
      continue
    }
    validateRows(key,rows)
    state[key] = key==='orders' && !allowed(user,'Order') ? mergeReportOrders(state.orders,rows) : rows
  }
  state.updatedAt = new Date().toISOString()
  procurement.reconcile(state,state.updatedAt)
  const write=db.prepare('UPDATE staff_workspaces SET version=version+1, data=? WHERE account_id=? AND version=?').run(JSON.stringify(state),String(user.id),version)
  if (!write.changes) throw failure(409,'Data sudah berubah. Muat ulang lalu ulangi.')
  return {version:version+1}
}
async function handleWorkspace(req,res,url,user,db) {
  const reply=(status,data,type='application/json; charset=utf-8')=>{
    res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
    res.end(req.method==='HEAD' ? undefined : type.startsWith('application/json') ? JSON.stringify(data) : data)
  }
  try {
    if (url.pathname==='/seed.js' && ['GET','HEAD'].includes(req.method)) {
      const info={id:String(user.id),email:user.email,admin:user.admin,modules:user.modules}
      const seed=project(user,initialState())
      const js='window.SARALIE_ACCESS='+JSON.stringify(info)+';\nconst seed='+JSON.stringify(seed)+';\n'
      return reply(200,js,'text/javascript; charset=utf-8')
    }
    if (url.pathname==='/api/workspace') {
      if (req.method==='GET') return reply(200,readWorkspace(db,user))
      if (req.method==='PUT') return reply(200,writeWorkspace(db,user,req.workspaceBody))
    }
    reply(405,{error:'Metode tidak tersedia.'})
  } catch(error) {
    reply(error.status||500,{error:error.status?error.message:'Ruang kerja gagal diproses.'})
  }
}
module.exports={readWorkspace,writeWorkspace,handleWorkspace}
