'use strict'

const demoNamespace = new URLSearchParams(location.search).get('qa')
const KEY = ['1', 'manager'].includes(demoNamespace)
  ? 'saralie-local-qa-' + demoNamespace + '-v1'
  : 'saralie-local-demo-v1'
let state = loadDemoState(seed, KEY)
let page = 'Dashboard',
  orderFilter = 'Semua',
  orderStatusFilter = 'Semua',
  orderLateOnly = false
let stockCat = 'Produk Jadi',
  taskFilter = 'Semua',
  feedbackFilter = 'Semua',
  teamTab = 'Direktori',
  searchText = ''
const statuses = [
  'Baru',
  'Dikonfirmasi',
  'Disiapkan',
  'Dikirim',
  'Selesai',
  'Dibatalkan'
]
// Each feature registers its own renderer and form when the document loads.
var dashboard,
  ordersPage,
  tasksPage,
  stockPage,
  feedbackPage,
  teamPage,
  setPage,
  render
var newOrder, newTask, stockMove, newFeedback, feedbackDetail
function esc(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (ch) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        ch
      ]
  )
}
function money(value) {
  return 'Rp ' + Number(value).toLocaleString('id-ID')
}
function qtyFmt(value) {
  return Number(value).toLocaleString('id-ID', { maximumFractionDigits: 3 })
}
function date(value) {
  return new Date(value + 'T00:00:00').toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
}
function save() {
  return saveDemoState()
}
function trySaveDemo() {
  try {
    save()
    return true
  } catch (error) {
    if (error.name === 'AbortError') return false
    throw error
  }
}
function toast(message) {
  const el = document.getElementById('toast')
  el.textContent = message
  el.classList.add('show')
  clearTimeout(toast.timer)
  toast.timer = setTimeout(() => el.classList.remove('show'), 3200)
}
function badge(text) {
  let c = 'gray'
  if (
    [
      'Selesai',
      'Disetujui',
      'Ditindaklanjuti',
      'Done',
      'Masuk',
      'Aktif'
    ].includes(text)
  )
    c = 'green'
  else if (['Baru', 'Menunggu', 'Blocked', 'Rendah', 'Keluar'].includes(text))
    c = 'orange'
  else if (['Dibatalkan', 'Ditolak', 'Tinggi', 'Terlambat'].includes(text))
    c = 'red'
  else if (
    [
      'Doing',
      'Ditinjau',
      'Dikonfirmasi',
      'Disiapkan',
      'Dikirim',
      'Sedang'
    ].includes(text)
  )
    c = 'blue'
  return `<span class="badge ${c}"><i class="dot"></i>${esc(text)}</span>`
}
function head(title, sub, action = '') {
  return `<div class="pagehead"><div><div class="eyebrow">SARALIE · DEMO</div><h1>${title}</h1><p class="sub">${sub}</p></div>${action}</div>`
}
function showModal(title, body) {
  document.getElementById('modalRoot').innerHTML =
    `<div class="modal-backdrop" data-close-bg><section class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-head"><div><div class="eyebrow">FORM DEMO</div><h2>${esc(title)}</h2></div><button class="close" data-close aria-label="Tutup">×</button></div>${body}</section></div>`
}
function closeModal() {
  document.getElementById('modalRoot').innerHTML = ''
}
function orderDetail(id) {
  const o = state.orders.find((x) => x.id === id)
  if (!o) return
  const current = statuses.indexOf(o.status)
  let next = current < 4 ? statuses[current + 1] : null
  showModal(
    `Order ${esc(o.id)}`,
    `<div class="notice" style="margin-bottom:14px">Detail dan nominal ini hanya simulasi. Sumber: <b>${esc(o.source)}</b>.</div><div class="detail-grid"><div class="detail-cell"><small>Pemesan demo</small><b>${esc(o.buyer)}</b></div><div class="detail-cell"><small>Status</small>${badge(o.status)}</div><div class="detail-cell"><small>Kanal penjualan / PO eksternal</small><b>${esc(o.socialChannel || 'Belum dicatat')} · ${esc(o.poReference || '—')}</b><button class="btn" data-tag-order="${esc(o.id)}">Edit kanal</button></div><div class="detail-cell"><small>Produk</small><b>${esc(o.product)}</b></div><div class="detail-cell"><small>Jumlah / nilai simulasi</small><b>${qtyFmt(o.qty)} pcs · ${money(o.total)}</b></div><div class="detail-cell"><small>Tanggal masuk</small><b>${date(o.date)}</b></div><div class="detail-cell"><small>Tenggat demo</small><b>${date(o.due)}</b></div></div><p class="muted" style="font-size:12px;margin:14px 0">${esc(o.note)}</p><div class="form-actions"><button class="btn" data-close>Tutup</button>${!['Selesai', 'Dibatalkan'].includes(o.status) ? `<button class="btn danger" data-cancel-order="${esc(o.id)}">Batalkan order</button>` : ''}${next ? `<button class="btn primary" data-next-order="${esc(o.id)}">Lanjut ke ${next}</button>` : ''}</div>`
  )
}
function stockDetail(id) {
  let s = state.stock.find((x) => x.id === id)
  if (!s) return
  showModal(
    esc(s.name),
    `<div class="detail-grid"><div class="detail-cell"><small>Saldo simulasi</small><b>${qtyFmt(s.qty)} ${esc(s.unit)}</b></div><div class="detail-cell"><small>Minimum</small><b>${qtyFmt(s.min)} ${esc(s.unit)}</b></div><div class="detail-cell"><small>Kategori</small><b>${esc(s.category)}</b></div><div class="detail-cell"><small>Lokasi demo</small><b>${esc(s.loc)}</b></div></div><h3 style="font-size:13px;margin:17px 0 7px">Mutasi terbaru</h3><div class="mini-list">${s.moves.map((m) => `<div class="mini-row"><div><b>${badge(m.type)} &nbsp; ${qtyFmt(m.qty)} ${esc(s.unit)}</b><small>${esc(m.reason)}</small></div><small>${date(m.date)}</small></div>`).join('') || '<p class="muted">Belum ada mutasi.</p>'}</div><div class="form-actions"><button class="btn" data-close>Tutup</button><button class="btn primary" data-move-item="${esc(s.id)}">Catat mutasi</button></div>`
  )
}
function updateOrder(id, cancel) {
  const order = state.orders.find((o) => o.id === id)
  if (!order || ['Selesai', 'Dibatalkan'].includes(order.status)) return
  const step = statuses.indexOf(order.status)
  if (step < 0 || step >= 4) return
  order.status = cancel ? 'Dibatalkan' : statuses[step + 1]
  if (!trySaveDemo()) return
  closeModal()
  render()
  toast(cancel ? 'Order dibatalkan.' : 'Tahap order disimpan.')
}
document.addEventListener('click', (event) => {
  if (event.target.matches('[data-close-bg]')) {
    closeModal()
    return
  }
  const target = event.target.closest('button')
  if (!target) {
    const stockCard = event.target.closest('article[data-stock]')
    if (stockCard) stockDetail(stockCard.dataset.stock)
    return
  }
  const data = target.dataset
  if (target.hasAttribute('data-close')) closeModal()
  else if (data.nav) setPage(data.nav)
  else if (data.order) orderDetail(data.order)
  else if (data.stock) stockDetail(data.stock)
  else if (data.moveItem) stockMove(data.moveItem)
  else if (data.nextOrder) updateOrder(data.nextOrder, false)
  else if (data.cancelOrder) {
    const id = esc(data.cancelOrder)
    showModal(
      'Batalkan pesanan?',
      `<p>Order <b>${id}</b> akan ditutup dengan status Dibatalkan.</p>
      <div class="form-actions"><button class="btn" data-order="${id}">Pertahankan order</button>
      <button class="btn danger" data-confirm-cancel="${id}">Ya, batalkan order</button></div>`
    )
  } else if (data.confirmCancel) updateOrder(data.confirmCancel, true)
  else if (data.action === 'new-feedback') newFeedback()
  else if (data.feedback) feedbackDetail(data.feedback)
  else if (data.feedbackFilter) {
    feedbackFilter = data.feedbackFilter
    render()
  } else if (data.teamTab) {
    teamTab = data.teamTab
    render()
  }
})
document.addEventListener('dragstart', (event) => {
  const card = event.target.closest('[data-task-card]')
  if (card && event.dataTransfer)
    event.dataTransfer.setData('text/plain', card.dataset.taskCard)
})
document.addEventListener('dragover', (event) => {
  const col = event.target.closest('[data-column]')
  if (col) {
    event.preventDefault()
    col.classList.add('over')
  }
})
document.addEventListener('dragleave', (event) =>
  event.target.closest('[data-column]')?.classList.remove('over')
)
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeModal()
})
