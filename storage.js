'use strict'

;(function initSaralieAccess() {
  const raw = window.SARALIE_ACCESS || null
  const known = ['Order', 'Tugas', 'Stok', 'Pengadaan', 'Omzet', 'Kemitraan', 'Pelamar affiliate', 'Feedback', 'Tim']
  const modules = new Set(Array.isArray(raw?.modules) ? raw.modules.filter((name) => known.includes(name)) : [])
  const admin = raw?.admin === true
  const can = (name) => name === 'Dashboard' || raw === null || admin || modules.has(name)
  const visibleModules = (items) => items.filter(([name]) => can(name))
  const logout = () => {
    if (raw === null) return false
    const request = new XMLHttpRequest()
    request.open('POST', '/api/logout', false)
    request.withCredentials = true
    request.setRequestHeader('Content-Type', 'application/json')
    request.send('{}')
    location.reload()
    return true
  }
  window.SaralieAccess = {
    raw, id: raw?.id || 'local-demo', email: raw?.email || '', admin, modules,
    production: () => raw !== null,
    emptyData: () => !admin && modules.size === 0,
    can, visibleModules, guardPage: can, logout
  }
})()

// Keep a committed snapshot so a rejected write never changes the visible balance.
let committedDemoState
let storedDemoText
let startupNotice = ''
let workspaceVersion
let productionWorkspaceReady = false

function workspaceRequest(method, body) {
  const request = new XMLHttpRequest()
  request.open(method, '/api/workspace', false)
  request.withCredentials = true
  request.setRequestHeader('Accept', 'application/json')
  if (body !== undefined) request.setRequestHeader('Content-Type', 'application/json')
  request.send(body === undefined ? null : JSON.stringify(body))
  return request
}

function emptyWorkspace() {
  return {
    orders: [], tasks: [], stock: [], team: [], leave: [], feedback: [],
    testimonials: [], partnerships: [], purchaseOrders: [], suppliers: [],
    activity: [], updatedAt: '2026-12-06T02:20:00.000Z'
  }
}

function readWorkspaceFromServer() {
  productionWorkspaceReady = false
  try {
    const response = workspaceRequest('GET')
    if (response.status !== 200) throw new Error('workspace')
    const payload = JSON.parse(response.responseText)
    if (!payload || !payload.state || !['string', 'number'].includes(typeof payload.version) || !validDemoLists(payload.state))
      throw new Error('format')
    const model = Object.assign(emptyWorkspace(), structuredClone(payload.state))
    for (const key of ['orders', 'tasks', 'stock', 'team', 'leave', 'feedback', 'testimonials', 'partnerships', 'purchaseOrders', 'suppliers', 'activity'])
      if (!Array.isArray(model[key])) model[key] = []
    if (!Number.isFinite(Date.parse(model.updatedAt))) model.updatedAt = '2026-12-06T02:20:00.000Z'
    model.activity = model.activity.filter((item) => item && typeof item.text === 'string' && Number.isFinite(Date.parse(item.at)))
    workspaceVersion = payload.version
    committedDemoState = structuredClone(model)
    productionWorkspaceReady = true
    startupNotice = ''
    return model
  } catch {
    startupNotice = 'Workspace server tidak dapat dimuat. Muat ulang atau hubungi admin.'
    return emptyWorkspace()
  }
}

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
    if (stored[key] === undefined) continue
    if (
      !Array.isArray(stored[key]) ||
      !stored[key].every(
        (row) => row && fields.every((f) => typeof row[f] === 'string')
      )
    )
      return false
  }
  return (
    (!Array.isArray(stored.stock) || stored.stock.every(
      (row) =>
        Number.isFinite(row.qty) &&
        Number.isFinite(row.min) &&
        Array.isArray(row.moves)
    )) &&
    (!Array.isArray(stored.feedback) || stored.feedback.every(
      (row) =>
        Number.isInteger(row.rating) && row.rating >= 1 && row.rating <= 5
    ))
  )
}

function loadDemoState(example, key) {
  if (window.SaralieAccess?.production()) return readWorkspaceFromServer()
  productionWorkspaceReady = false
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
  if (window.SaralieAccess?.production()) return saveWorkspaceToServer(activityText)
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

function saveWorkspaceToServer(activityText) {
  if (!productionWorkspaceReady) throw new DOMException('Workspace belum siap', 'AbortError')
  try {
    const now = new Date().toISOString()
    const access = window.SaralieAccess
    const canReconcile = !access || (access.can('Stok') && access.can('Pengadaan'))
    const purchaseChanges = typeof Procurement === 'undefined' || !canReconcile ? [] : Procurement.reconcile(state, now)
    const text = [activityText || describeDemoChange(committedDemoState, state), ...purchaseChanges].join(' · ')
    state.updatedAt = now
    state.activity = [{ text, at: now }, ...(state.activity || [])].slice(0, 100)
    const response = workspaceRequest('PUT', { state, version: workspaceVersion })
    if (response.status === 409) {
      state = readWorkspaceFromServer()
      closeModal()
      render()
      toast('Data berubah di tab lain. Nilai terbaru dimuat; ulangi perubahan.')
      throw new DOMException('Versi workspace sudah usang', 'AbortError')
    }
    if (response.status < 200 || response.status >= 300) throw new Error('write')
    const result = JSON.parse(response.responseText)
    if (!result || !['string', 'number'].includes(typeof result.version)) throw new Error('version')
    workspaceVersion = result.version
    committedDemoState = structuredClone(state)
  } catch (error) {
    if (error.name === 'AbortError') throw error
    state = structuredClone(committedDemoState)
    render()
    toast('Perubahan gagal disimpan ke server dan dibatalkan.')
    throw new DOMException('Perubahan workspace dibatalkan', 'AbortError')
  }
}

window.addEventListener('storage', (event) => {
  if (window.SaralieAccess?.production()) return
  if (event.key !== KEY && event.key !== null) return
  state = loadDemoState(seed, KEY)
  closeModal()
  render()
  toast('Data dari tab lain sudah dimuat.')
})
