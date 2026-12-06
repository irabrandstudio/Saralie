'use strict'

const dashboardModules = [
  ['Dashboard', 'dashboard'],
  ['Order', 'receipt_long'],
  ['Tugas', 'view_kanban'],
  ['Stok', 'inventory_2'],
  ['Pengadaan', 'receipt_long'],
  ['Omzet', 'receipt_long'],
  ['Kemitraan', 'group'],
  ['Pelamar affiliate', 'group'],
  ['Feedback', 'rate_review'],
  ['Tim', 'group']
]
const channelNames = ['Customer', 'Affiliate', 'Butik', 'Distributor']
const seriesColors = ['#275216', '#3E6B2C', '#829776', '#D0E7C1']
const dateAnchor = '2026-12-06'
let chartDays = 7
let selectedDay = 3
const accessClient = window.SaralieAccess
const canModule = (name) => !accessClient || accessClient.can(name)
const allowedDashboardModules = () => accessClient ? accessClient.visibleModules(dashboardModules) : dashboardModules
const originalMoney = money
money = (value) => canModule('Omzet') ? originalMoney(value) : '—'

function symbol(name) {
  return `<span aria-hidden="true" class="ms">${name}</span>`
}
function lastUpdated(iso) {
  return new Date(iso).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  })
}
function moduleNav() {
  return allowedDashboardModules()
    .map(
      ([name, icon]) =>
        `<button class="kp-nav-item ${page === name ? 'is-active' : ''}" data-nav="${name}" ${page === name ? 'aria-current="page"' : ''}>${symbol(icon)}<span>${name}</span></button>`
    )
    .join('')
}

function buildFrame() {
  document.querySelector('.brand').innerHTML =
    `<span class="brand-symbol">${symbol('eco')}</span><b>SARALIE</b><span class="mobile-role">Tim internal</span>`
  document.querySelector('.sidebar-foot').innerHTML =
    `<span class="side-spark">${symbol('auto_awesome')}</span><b>Ruang kerja demo</b><p>Latih alur operasional bersama 10 anggota tim fiktif.</p><button type="button" data-help>Panduan demo</button>`
  const topModules = allowedDashboardModules()
  const authActions = accessClient?.production()
    ? `${accessClient.admin ? '<a class="btn small" href="/admin">Admin</a>' : ''}<button type="button" class="btn small" data-logout>Keluar</button>`
    : ''
  document.querySelector('.topbar').innerHTML =
    `<label class="top-select">${symbol('filter_list')}<select aria-label="Pilih modul" id="moduleSelect">${topModules.map(([name]) => `<option>${name}</option>`).join('')}</select>${symbol('expand_more')}</label>
    <span hidden id="crumb">Dashboard</span>
    <div class="top-tools"><div class="global-search"><label>${symbol('search')}<input type="search" aria-label="Cari di ruang kerja" placeholder="Cari order, produk, atau tugas…" id="allSearch" autocomplete="off"></label><div id="allMatches" hidden></div></div>
    <label class="top-select date-select">${symbol('calendar_today')}<select id="headerRange" aria-label="Periode grafik dashboard"><option value="7">7 hari terakhir</option><option value="30">30 hari terakhir</option></select>${symbol('expand_more')}</label>
    <button type="button" class="bell-button" data-inbox aria-label="Buka pemberitahuan">${symbol('notifications')}<i></i></button>
    ${authActions}<span class="user-avatar" aria-label="${esc(accessClient?.email || 'Admin demo')}" title="${esc(accessClient?.email || 'Admin demo')}">${esc((accessClient?.email || 'AD').slice(0,2).toUpperCase())}</span></div>`
}

function metric(label, help, number, chip, target) {
  return `<button type="button" class="kp-card kp-kpi" data-drill="${target}"><span class="metric-top"><strong>${label}</strong><small>${help}</small></span><span class="metric-bottom"><b>${number}</b><small>${chip}</small></span></button>`
}
function chartData() {
  const days = Array.from({ length: chartDays }, (_, index) => {
    const date = new Date(dateAnchor + 'T12:00:00Z')
    date.setUTCDate(date.getUTCDate() - chartDays + 1 + index)
    const day = date.toISOString().slice(0, 10)
    const orders = state.orders.filter((order) => order.date === day)
    return {
      day,
      label: date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC'
      }),
      total: orders.length,
      open: orders.filter(
        (order) => !['Selesai', 'Dibatalkan'].includes(order.status)
      ).length
    }
  })
  return days
}

function chartMarkup() {
  const days = chartData(),
    ceiling = Math.max(4, ...days.map((d) => d.total))
  const x = (i) => 44 + (i * 616) / (days.length - 1),
    y = (value) => 195 - (value * 174) / ceiling
  const path = (key) =>
    days.map((d, i) => (i ? 'L' : 'M') + x(i) + ',' + y(d[key])).join(' ')
  const index = Math.min(selectedDay, days.length - 1),
    current = days[index]
  const tipX = x(index) > 490 ? x(index) - 151 : x(index) + 10
  const tipY = Math.min(118, Math.max(8, y(current.total) - 65))
  return `<svg class="order-chart" viewBox="0 0 680 230" role="img" aria-label="Order masuk dan order yang masih terbuka. Titik terpilih ${current.label}, ${current.total} masuk dan ${current.open} terbuka.">
    <defs><linearGradient id="revenueArea" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#275216" stop-opacity=".2"/><stop offset="1" stop-color="#275216" stop-opacity=".035"/></linearGradient></defs>
    ${[0, 1, 2, 3, 4].map((i) => `<line x1="44" x2="660" y1="${y((i * ceiling) / 4)}" y2="${y((i * ceiling) / 4)}" stroke="#E2E3DB" stroke-dasharray="3 3"/><text x="20" y="${y((i * ceiling) / 4) + 4}" text-anchor="end">${+((i * ceiling) / 4).toFixed(1)}</text>`).join('')}
    <path d="${path('total')} L660,195 L44,195 Z" fill="url(#revenueArea)"/>
    <path d="${path('total')}" stroke="#275216" stroke-width="2.5" fill="none" stroke-linejoin="round"/>
    <path d="${path('open')}" stroke="#829776" stroke-width="2" fill="none" stroke-linejoin="round"/>
    <line x1="${x(index)}" x2="${x(index)}" y1="20" y2="195" stroke="#C2C9BA"/>
    ${['total', 'open'].map((k, i) => `<circle cx="${x(index)}" cy="${y(current[k])}" r="${5 - i}" fill="${i ? '#829776' : '#275216'}" stroke="white" stroke-width="2"/>`).join('')}
    <g transform="translate(${tipX} ${tipY})" pointer-events="none"><rect width="140" height="58" rx="8" fill="white" stroke="#C2C9BA"/><text x="12" y="17">${current.label}</text><text x="12" y="34" fill="#275216">Order masuk · ${current.total}</text><text x="12" y="50">Masih terbuka · ${current.open}</text></g>
    ${days.map((d, i) => (chartDays === 7 || i % 5 === 0 || i === days.length - 1 ? `<text x="${x(i)}" y="219" text-anchor="middle">${d.label}</text>` : '') + `<rect data-chart-day="${i}" x="${x(i) - 8}" y="10" width="16" height="188" fill="transparent"><title>${d.label} · ${d.total} order</title></rect>`).join('')}
  </svg>`
}
const referenceMap =
  '<svg viewBox="0 0 180 140" class="region-map" aria-hidden="true"><path d="M18,52 42,46 58,56 50,74 24,70Z" fill="#275216"/><path d="M62,40 94,32 114,48 96,68 68,62Z" fill="#3E6B2C"/><path d="M118,26 156,22 166,44 140,56 118,44Z" fill="#829776"/><path d="M36,84 74,78 86,98 64,116 34,104Z" fill="#D0E7C1"/><path d="M92,76 132,74 144,96 124,114 94,102Z" fill="#3E6B2C"/><path d="M142,88 168,86 172,108 150,114Z" fill="#B7CDA9"/></svg>'

function regionChart() {
  const counts = new Map()
  state.orders.forEach((order) => {
    const name = order.region || 'Belum diisi'
    counts.set(name, 1 + (counts.get(name) || 0))
  })
  const regions = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 4)
  return (
    referenceMap +
    `<div class="region-rows">${regions.map(([name, n], i) => `<div><div><span>${esc(name)}</span><small>${n} order</small></div><i><b style="width:${(100 * n) / Math.max(1, regions[0][1])}%;background:${seriesColors[i]}"></b></i></div>`).join('')}</div>`
  )
}
function channelChart() {
  const total = state.orders.length
  const counts = channelNames.map(
    (name) => state.orders.filter((o) => o.source === name).length
  )
  let remaining = total
  const circles = counts
    .map((amount, i) => {
      const radius = total ? 65 * Math.sqrt(remaining / total) : 0
      remaining -= amount
      return `<circle cx="70" cy="${135 - radius}" r="${radius}" fill="${seriesColors[i]}"/>`
    })
    .join('')
  return `<svg viewBox="0 0 140 140" aria-hidden="true">${circles}<text x="70" y="24" text-anchor="middle" fill="white">${total ? Math.round((100 * counts[0]) / total) : 0}%</text></svg>
    <div class="channel-key">${channelNames.map((name, i) => `<button data-source="${name}"><i style="background:${seriesColors[i]}"></i><span>${name}</span><b>${total ? Math.round((100 * counts[i]) / total) : 0}%</b></button>`).join('')}</div>`
}
function stageChart() {
  const counts = statuses.map(
    (status) => state.orders.filter((order) => order.status === status).length
  )
  return statuses
    .map(
      (name, i) =>
        `<button class="stage-col" data-stage="${name}" title="${name} · ${counts[i]} order" aria-label="${name}, ${counts[i]} order"><small>${counts[i]}</small><i style="height:${Math.max(3, (113 * counts[i]) / Math.max(...counts, 1))}px;background:${i === counts.indexOf(Math.max(...counts)) ? '#275216' : i % 2 ? '#D0E7C1' : '#DEE5D5'}"></i><span>${['Br', 'Kf', 'Sp', 'Kr', 'Sl', 'Bt'][i]}</span></button>`
    )
    .join('')
}

function activityRows(list) {
  return list
    .map(
      (a, i) =>
        `<li><span class="activity-symbol">${symbol(['history', 'check_circle', 'inventory_2'][i % 3])}</span><div><b>${esc(a.text)}</b><time>${esc(lastUpdated(a.at))} WIB</time></div></li>`
    )
    .join('')
}
dashboard = function () {
  if (accessClient?.production() && startupNotice)
    return `<section class="page"><div class="pagehead"><div><div class="eyebrow">SARALIE · RUANG KERJA</div><h1>Dashboard</h1><p class="sub">${esc(startupNotice)}</p></div></div></section>`
  if (accessClient?.production() && accessClient.emptyData())
    return `<section class="page"><div class="pagehead"><div><div class="eyebrow">SARALIE · RUANG KERJA</div><h1>Dashboard</h1><p class="sub">Akun ini belum memiliki modul operasional. Hubungi admin untuk meminta akses.</p></div></div><div class="notice">Dashboard tetap tersedia. Setelah akses diberikan, modul akan muncul di navigasi.</div></section>`
  const open = state.orders.filter(
    (o) => !['Selesai', 'Dibatalkan'].includes(o.status)
  )
  const late = open.filter((o) => o.due < dateAnchor)
  const low = state.stock.filter((item) => item.qty < item.min)
  const fresh = state.feedback.filter((item) => item.status === 'Baru')
  const metrics = [
    ...(canModule('Order') ? [metric('Order terbuka', 'Pesanan yang sedang diproses', open.length, 'Aktif', 'open'), metric('Perlu perhatian', 'Order melewati tenggat kirim', late.length, 'Terlambat', 'late')] : []),
    ...(canModule('Stok') ? [metric('Stok rendah', 'Item di bawah batas minimum', low.length, 'Item', 'stock')] : []),
    ...(canModule('Feedback') ? [metric('Feedback baru', 'Masukan setelah pemakaian', fresh.length, 'Baru', 'feedback')] : [])
  ]
  const orderAnalytics = canModule('Order') ? `<section class="kp-analytics"><article class="kp-card kp-line-panel"><header><div><h2>Aktivitas pesanan</h2><p>Order masuk dan yang masih terbuka per tanggal pemesanan</p></div>
  <label class="top-select compact">${symbol('calendar_today')}<select id="chartRange" aria-label="Rentang grafik"><option value="7" ${chartDays === 7 ? 'selected' : ''}>7 hari</option><option value="30" ${chartDays === 30 ? 'selected' : ''}>30 hari</option></select>${symbol('expand_more')}</label></header>
  <div id="chartCanvas" tabindex="0" aria-label="Gunakan panah kiri dan kanan untuk melihat hari lain">${chartMarkup()}</div></article>
  <article class="kp-card kp-region-panel"><header><div><h2>Wilayah pengiriman</h2><p>Empat wilayah dengan order terbanyak</p></div></header><div class="region-grid">${regionChart()}</div></article></section>
  <section class="kp-lower"><article class="kp-card"><header><div><h2>Sumber order</h2><p>Distribusi pesanan dari empat kanal</p></div></header><div class="channel-chart">${channelChart()}</div></article>
  <article class="kp-card"><header><div><h2>Tahap pesanan</h2><p>Jumlah pesanan per status</p></div></header><div class="stage-chart">${stageChart()}</div></article>
  </section>` : ''
  const grants = allowedDashboardModules().filter(([name]) => name !== 'Dashboard')
  const shortcutPanel = grants.length ? `<section class="kp-card" style="margin-bottom:16px"><header><div><h2>Modul yang tersedia</h2><p>Buka modul sesuai akses akun Anda.</p></div></header><div class="form-actions">${grants.map(([name]) => `<button class="btn" data-nav="${esc(name)}">${esc(name)}</button>`).join('')}</div></section>` : ''
  const activityPanel = (!accessClient?.production() || accessClient.admin) ? `<section class="kp-card" style="margin-top:16px"><header><div><h2>Aktivitas tim</h2><p>Diperbarui ${esc(lastUpdated(state.updatedAt))} WIB</p></div><span class="live-label">Demo</span></header><ul class="recent-activity">${activityRows(state.activity.slice(0, 3))}</ul><button class="all-events" data-history>Lihat semua aktivitas</button></section>` : ''
  return `<div class="kp-dashboard" data-kp-dashboard><h1 class="sr-only">Dashboard operasional SARALIE</h1>${shortcutPanel}<section class="kp-kpis">${metrics.join('')}</section>${orderAnalytics}${activityPanel}</div>`
}

render = function () {
  if (!canModule(page)) page = 'Dashboard'
  const sidebar = document.getElementById('sideNav')
  sidebar.innerHTML = moduleNav()
  document.getElementById('moduleSelect').value = page
  document.getElementById('headerRange').value = String(chartDays)
  document.getElementById('crumb').textContent = page
  const main = document.getElementById('main')
  main.classList.toggle('kp-dashboard-root', page === 'Dashboard')
  document.body.dataset.kpPage = page
  main.innerHTML = {
    Dashboard: dashboard,
    Order: ordersPage,
    Tugas: tasksPage,
    Stok: stockPage,
    Pengadaan: purchasingPage,
    Omzet: socialSalesPage,
    Kemitraan: partnershipsPage,
    'Pelamar affiliate': applicantsPage,
    Feedback: feedbackPage,
    Tim: teamPage
  }[page]()
  restrictRenderedActions()
}
function navigateWorkspace(name) {
  if (!dashboardModules.some(([label]) => label === name)) return
  if (!canModule(name)) {
    page = 'Dashboard'
    render()
    toast('Modul ini belum diberikan untuk akun Anda.')
    return
  }
  page = name
  searchText = ''
  document.getElementById('allSearch').value = ''
  document.getElementById('allMatches').hidden = true
  render()
}
setPage = navigateWorkspace

function actionModule(element) {
  const data = element.dataset
  if (data.nav) return data.nav
  if (data.searchKind) return data.searchKind
  if (data.drill === 'open' || data.drill === 'late' || data.stage || data.source) return 'Order'
  if (data.drill === 'stock' || data.stockTab || data.moveItem || data.action === 'stock-move' || data.stock) return page === 'Pengadaan' ? 'Pengadaan' : 'Stok'
  if (data.drill === 'feedback' || data.feedback || data.feedbackFilter || data.action === 'new-feedback') return 'Feedback'
  if (data.openPurchases || data.purchase || data.action === 'new-purchase') return 'Pengadaan'
  if (data.salesGroup || data.socialImport || data.tagOrder && page === 'Omzet') return 'Omzet'
  if (page === 'Omzet' && (data.order || data.tagOrder)) return 'Omzet'
  if (data.order || data.nextOrder || data.cancelOrder || data.confirmCancel || data.tagOrder) return 'Order'
  if (data.taskCard || data.taskStatus || data.action === 'new-task') return 'Tugas'
  if (data.partnershipAdd || data.partnershipEdit || data.partnershipDraft || data.partnershipMailto || data.partnershipEml || data.partnershipDownloadDoc || data.partnershipHandoff) return 'Kemitraan'
  if (data.teamTab || data.reviewLeave) return 'Tim'
  if (element.hasAttribute('data-inbox')) return canModule('Order') || canModule('Pengadaan') ? null : 'Pemberitahuan'
  if (element.hasAttribute('data-history')) return 'Tim'
  return null
}

function restrictRenderedActions() {
  const candidates = document.querySelectorAll('[data-nav], [data-search-kind], [data-drill], [data-stage], [data-source], [data-stock-tab], [data-move-item], [data-stock], [data-action], [data-feedback], [data-feedback-filter], [data-open-purchases], [data-purchase], [data-sales-group], [data-social-import], [data-tag-order], [data-order], [data-next-order], [data-cancel-order], [data-confirm-cancel], [data-task-card], [data-task-status], [data-partnership-add], [data-partnership-edit], [data-partnership-draft], [data-partnership-mailto], [data-partnership-eml], [data-partnership-download-doc], [data-partnership-handoff], [data-team-tab], [data-review-leave], [data-history], [data-inbox]')
  for (const element of candidates) {
    const required = actionModule(element)
    if (!required || canModule(required)) continue
    const control = element.closest('button, a, select, article') || element
    control.remove()
  }
}

document.addEventListener('click', (event) => {
  const control = event.target.closest?.('button, a, select, article')
  if (!control) return
  if (control.hasAttribute('data-logout')) {
    event.preventDefault()
    accessClient?.logout()
    return
  }
  const required = actionModule(control)
  if (required && !canModule(required)) {
    event.preventDefault()
    event.stopImmediatePropagation()
    toast('Akses modul ini belum diberikan untuk akun Anda.')
  }
}, true)

function drillOrder(status = 'Semua', source = 'Semua', late = false) {
  orderFilter = source
  orderStatusFilter = status
  orderLateOnly = late
  navigateWorkspace('Order')
}
function showInbox() {
  const issues = canModule('Order') ? state.orders.filter(
    (o) => !['Dibatalkan', 'Selesai'].includes(o.status) && o.due < dateAnchor
  ) : []
  const waiting = canModule('Pengadaan') ? state.purchaseOrders.filter(po => po.status === Procurement.pending) : []
  const procurementIssues = waiting.map(po => `<button class="btn inbox-item" data-open-purchases>${esc(po.id)} · ${esc(po.itemName)} · ${qtyFmt(po.qty)} ${esc(po.unit)} menunggu konfirmasi</button>`).join('')
  showModal(
    'Pemberitahuan',
    `<div class="mini-list">${procurementIssues}${issues.map((o) => `<button class="btn inbox-item" data-order="${esc(o.id)}">${esc(o.id)} · Tenggat ${date(o.due)}</button>`).join('') || (!procurementIssues ? '<p>Tidak ada pemberitahuan untuk modul yang tersedia.</p>' : '')}</div>`
  )
}
function searchWorkspace(term) {
  const q = term.trim().toLocaleLowerCase('id-ID')
  const result = document.getElementById('allMatches')
  if (!q) {
    result.hidden = true
    return
  }
  const sources = [
    ...(canModule('Order') || canModule('Omzet') ? state.orders : []).map((o) => ({
      label: o.id + ' · ' + o.buyer,
      kind: canModule('Order') ? 'Order' : 'Omzet',
      id: o.id
    })),
    ...(canModule('Stok') ? state.stock : []).map((s) => ({ label: s.name, kind: 'Stok', id: s.id })),
    ...(canModule('Tugas') ? state.tasks : []).map((t) => ({ label: t.title, kind: 'Tugas', id: t.id }))
  ]
  const hits = sources
    .filter((hit) => hit.label.toLocaleLowerCase('id-ID').includes(q))
    .slice(0, 7)
  result.innerHTML =
    hits
      .map(
        (hit) =>
          `<button data-search-kind="${hit.kind}" data-hit="${esc(hit.id)}"><b>${esc(hit.label)}</b><small>${hit.kind}</small></button>`
      )
      .join('') || '<p>Tidak ada hasil.</p>'
  result.hidden = false
}
document.addEventListener('click', (event) => {
  const btn = event.target.closest('button')
  if (!event.target.closest('.global-search'))
    document.getElementById('allMatches').hidden = true
  if (!btn) return
  const { drill, stage, source, hit, searchKind } = btn.dataset
  if (drill === 'late') drillOrder('Semua', 'Semua', true)
  if (drill === 'open') drillOrder('Terbuka')
  if (drill === 'stock') {
    stockCat = 'Stok rendah'
    navigateWorkspace('Stok')
  }
  if (drill === 'feedback') {
    feedbackFilter = 'Baru'
    navigateWorkspace('Feedback')
  }
  if (stage) drillOrder(stage)
  if (source) drillOrder('Semua', source)
  if (btn.hasAttribute('data-inbox')) showInbox()
  if (btn.hasAttribute('data-open-purchases')) {
    purchasingTab = 'Pesanan maklon'; closeModal(); navigateWorkspace('Pengadaan')
  }
  if (btn.hasAttribute('data-history'))
    showModal(
      'Aktivitas tim',
      `<ul class="recent-activity">${activityRows(state.activity)}</ul>`
    )
  if (btn.hasAttribute('data-help'))
    showModal(
      'Panduan demo',
      '<ol class="demo-guide"><li>Buka Perlu perhatian untuk meninjau order yang terlambat.</li><li>Catat tugas pengepakan, lalu periksa stok sebelum mengirim.</li><li>Catat pengalaman pemakai di Feedback. Pilih dan periksa izin sebelum menampilkan testimoni.</li></ol><p>Data fiktif pada browser ini. Tanggal simulasi 6 Desember 2026.</p>'
    )
  if (hit) {
    navigateWorkspace(searchKind)
    if (searchKind === 'Order' || searchKind === 'Omzet') orderDetail(hit)
    if (searchKind === 'Stok') stockDetail(hit)
    if (searchKind === 'Tugas') {
      const task = state.tasks.find((t) => t.id === hit)
      if (task)
        showModal(
          task.title,
          `<p>${esc(task.desc)}</p><p>${esc(task.assignee)} · ${esc(task.status)} · ${date(task.due)}</p>`
        )
    }
  }
})
document.addEventListener('input', (event) => {
  if (event.target.id === 'allSearch') searchWorkspace(event.target.value)
})
document.addEventListener('change', (event) => {
  if (event.target.id === 'moduleSelect') navigateWorkspace(event.target.value)
  if (['chartRange', 'headerRange'].includes(event.target.id)) {
    chartDays = Number(event.target.value) === 30 ? 30 : 7
    selectedDay = Math.floor(chartDays / 2)
    navigateWorkspace('Dashboard')
  }
})
function selectChartDay(index) {
  selectedDay = Math.max(0, Math.min(chartDays - 1, index))
  document.getElementById('chartCanvas').innerHTML = chartMarkup()
}
document.addEventListener('pointerdown', (event) => {
  const point = event.target.closest('[data-chart-day]')
  if (point) selectChartDay(Number(point.dataset.chartDay))
})
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape')
    document.getElementById('allMatches').hidden = true
  if (
    event.target.id === 'allSearch' &&
    ['Enter', 'ArrowDown'].includes(event.key)
  ) {
    const match = document.querySelector('#allMatches:not([hidden]) button')
    if (match) {
      event.preventDefault()
      if (event.key === 'Enter') match.click()
      else match.focus()
    }
  }
  if (
    event.target.id === 'chartCanvas' &&
    ['ArrowLeft', 'ArrowRight'].includes(event.key)
  ) {
    event.preventDefault()
    selectChartDay(selectedDay + (event.key === 'ArrowLeft' ? -1 : 1))
  }
})
buildFrame()
render()
const openingOrders = (!accessClient?.production() || (canModule('Stok') && canModule('Pengadaan'))) ? Procurement.reconcile(state) : []
if (openingOrders.length) {
  try { saveDemoState(openingOrders.join(' · ')); render() }
  catch (error) { if (error.name !== 'AbortError') throw error }
}
