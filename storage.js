'use strict'

// Keep a committed snapshot so a rejected write never changes the visible balance.
let committedDemoState
let storedDemoText
let startupNotice = ''

function validDemoLists(stored) {
  const textFields = {
    orders: ['id', 'source', 'buyer', 'product', 'due', 'date', 'status'],
    tasks: ['id', 'title', 'assignee', 'due', 'status'],
    stock: ['id', 'name', 'unit', 'category'],
    team: ['id', 'name', 'role'],
    leave: ['id', 'name', 'status', 'start', 'end'],
    feedback: ['id', 'text', 'status', 'product', 'date']
  }
  if (!stored || typeof stored !== 'object') return false
  for (const [key, fields] of Object.entries(textFields)) {
    if (
      !Array.isArray(stored[key]) ||
      !stored[key].every(
        (row) => row && fields.every((f) => typeof row[f] === 'string')
      )
    )
      return false
  }
  return (
    stored.stock.every(
      (row) =>
        Number.isFinite(row.qty) &&
        Number.isFinite(row.min) &&
        Array.isArray(row.moves)
    ) &&
    stored.feedback.every(
      (row) =>
        Number.isInteger(row.rating) && row.rating >= 1 && row.rating <= 5
    )
  )
}

function loadDemoState(example, key) {
  let model = structuredClone(example)
  try {
    storedDemoText = localStorage.getItem(key)
    if (storedDemoText) {
      const stored = JSON.parse(storedDemoText)
      if (!validDemoLists(stored)) throw new Error('format')
      model = stored
    }
  } catch {
    startupNotice = 'Data lokal tidak dapat dibaca. Menampilkan contoh awal.'
  }
  if (!Array.isArray(model.testimonials)) model.testimonials = []
  if (!Number.isFinite(Date.parse(model.updatedAt)))
    model.updatedAt = '2026-12-06T02:20:00.000Z'
  if (!Array.isArray(model.activity))
    model.activity = [
      { text: 'Order SO-26041 dibuat', at: '2026-12-06T02:20:00.000Z' },
      { text: 'Feedback F-02 ditinjau', at: '2026-12-05T08:10:00.000Z' },
      { text: 'Penerimaan stok contoh dicatat', at: '2026-12-05T04:45:00.000Z' }
    ]
  model.activity = model.activity.filter(
    (item) =>
      item &&
      typeof item.text === 'string' &&
      Number.isFinite(Date.parse(item.at))
  )
  if (!Array.isArray(model.partnerships)) {
    model.partnerships = [
      {id:'MIT-001',type:'Distributor',name:'Distributor Nusantara Demo',contactName:'Rina Demo',email:'distributor@example.invalid',phone:'',notes:'Mitra distribusi fiktif.',draft:null},
      {id:'MIT-002',type:'Affiliate',name:'Kreator Contoh',contactName:'Dita Demo',email:'affiliate@example.invalid',phone:'',notes:'Mitra affiliate fiktif.',draft:null}
    ]
  }
  if (typeof Procurement !== 'undefined') Procurement.defaults(model)
  const fixtures = new Map(example.orders.map(o => [o.id,o]))
  for (const order of model.orders) {
    const fixture = fixtures.get(order.id)
    if (order.socialChannel === undefined && fixture?.socialChannel &&
        ['buyer','product','qty','total','date'].every(k => order[k] === fixture[k])) {
      order.socialChannel = fixture.socialChannel
      order.poReference = fixture.poReference
    }
  }
  committedDemoState = structuredClone(model)
  return model
}

function changedRecord(list, previous) {
  const before = new Map(previous.map((item) => [item.id, item]))
  return list.find(
    (item) => JSON.stringify(item) !== JSON.stringify(before.get(item.id))
  )
}

function describeDemoChange(before, after) {
  const order = changedRecord(after.orders, before.orders)
  if (order) return 'Order ' + order.id + ' · ' + order.status
  const task = changedRecord(after.tasks, before.tasks)
  if (task) return task.title + ' · ' + task.status
  const stock = changedRecord(after.stock, before.stock)
  if (stock)
    return 'Mutasi ' + stock.name + ' · saldo ' + stock.qty + ' ' + stock.unit
  const feedback = changedRecord(after.feedback, before.feedback)
  if (feedback) return 'Feedback ' + feedback.id + ' · ' + feedback.status
  const quote = changedRecord(
    after.testimonials || [],
    before.testimonials || []
  )
  if (quote) return 'Testimoni ' + quote.feedbackId + ' · ' + quote.status
  if (changedRecord(after.leave, before.leave))
    return 'Keputusan cuti demo tersimpan'
  return 'Catatan ruang kerja diperbarui'
}

function saveDemoState(activityText) {
  let conflict = false
  try {
    const current = localStorage.getItem(KEY)
    if (current !== storedDemoText) {
      conflict = true
      state = loadDemoState(seed, KEY)
      throw new Error('stale')
    }
    const now = new Date().toISOString()
    const purchaseChanges = typeof Procurement === 'undefined' ? [] : Procurement.reconcile(state,now)
    const text = [activityText || describeDemoChange(committedDemoState, state), ...purchaseChanges].join(' · ')
    state.updatedAt = now
    state.activity = [{ text, at: now }, ...state.activity].slice(0, 100)
    const json = JSON.stringify(state)
    localStorage.setItem(KEY, json)
    storedDemoText = json
    committedDemoState = structuredClone(state)
  } catch {
    state = structuredClone(committedDemoState)
    if (conflict) closeModal()
    render()
    toast(
      conflict
        ? 'Tab lain memperbarui data. Periksa nilai terbaru lalu ulangi.'
        : 'Penyimpanan browser gagal. Perubahan dibatalkan. Periksa ruang atau izin penyimpanan.'
    )
    throw new DOMException('Perubahan demo dibatalkan', 'AbortError')
  }
}

window.addEventListener('storage', (event) => {
  if (event.key !== KEY && event.key !== null) return
  state = loadDemoState(seed, KEY)
  closeModal()
  render()
  toast('Data dari tab lain sudah dimuat.')
})
