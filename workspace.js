'use strict'

let directoryQuery = ''
let directoryRole = ''
let previousFocus
const demoDayLabel = '6 Desember 2026'
const attendanceOnDemoDay = new Map([
  ['TM-1', 'Hadir'],
  ['TM-2', 'Hadir'],
  ['TM-3', 'Dinas luar'],
  ['TM-4', 'Hadir'],
  ['TM-5', 'Hadir'],
  ['TM-6', 'Hadir'],
  ['TM-7', 'Hadir'],
  ['TM-8', 'Izin'],
  ['TM-9', 'Hadir'],
  ['TM-10', 'Hadir']
])

function directory() {
  const matching = state.team.filter(
    (member) =>
      member.name
        .toLocaleLowerCase('id')
        .includes(directoryQuery.trim().toLocaleLowerCase('id')) &&
      (!directoryRole || member.role === directoryRole)
  )
  const roles = [...new Set(state.team.map((member) => member.role))].sort()
  const controls = `<div class="filters directory-tools">
    <label class="search"><span aria-hidden="true">⌕</span><input id="directoryQuery" type="search" aria-label="Cari nama anggota" placeholder="Cari nama anggota…" value="${esc(directoryQuery)}"></label>
    <select class="select" aria-label="Filter peran" id="directoryRole"><option value="">Semua peran</option>${roles.map((role) => `<option ${directoryRole === role ? 'selected' : ''}>${esc(role)}</option>`).join('')}</select>
    ${directoryRole || directoryQuery ? '<button class="link" data-dir-reset>Hapus filter</button>' : ''}
    <small class="muted" aria-live="polite">${matching.length} dari ${state.team.length} anggota</small></div>`
  const cards = matching
    .map(
      (member) => `<article class="panel team-card">
    <div class="team-avatar" aria-hidden="true">${esc(
      member.name
        .split(' ')
        .map((word) => word[0])
        .slice(0, 2)
        .join('')
    )}</div>
    <div><b>${esc(member.name)}</b><small>${esc(member.role)} · ${esc(member.state)}</small></div>
  </article>`
    )
    .join('')
  return (
    controls +
    (cards
      ? `<div class="grid team-grid">${cards}</div>`
      : '<div class="panel empty">Tidak ada anggota yang cocok.</div>')
  )
}

function attendance() {
  const statuses = ['Hadir', 'Dinas luar', 'Izin']
  return `<section class="panel pad"><div class="section-title"><h2>Kehadiran harian</h2><small>${demoDayLabel}</small></div>
    <div class="attendance-summary">${statuses.map((status) => `<div><strong>${state.team.filter((m) => attendanceOnDemoDay.get(m.id) === status).length}</strong><span>${status}</span></div>`).join('')}</div>
    <p class="muted">Ringkasan dari jadwal contoh untuk ${state.team.length} anggota.</p></section>`
}

function leaveBoard() {
  const pending = state.leave.filter(
    (item) => item.status === 'Menunggu'
  ).length
  return `<section class="panel pad leave-board"><div class="section-title"><h2>Permintaan cuti</h2><span class="badge">${pending} menunggu</span></div>
  <div class="table-wrap"><table class="table"><thead><tr><th>Anggota</th><th>Periode</th><th>Keperluan contoh</th><th>Keputusan</th><th>Tindakan</th></tr></thead>
  <tbody>${state.leave
    .map(
      (
        item
      ) => `<tr><td data-label="Anggota"><b>${esc(item.name)}</b><small class="hr-note">${esc(item.team)}</small></td>
  <td data-label="Periode">${date(item.start)}${item.start === item.end ? '' : ' – ' + date(item.end)}</td><td data-label="Keperluan contoh">${esc(item.reason)}</td>
  <td data-label="Keputusan">${badge(item.status)}${item.note ? `<small class="hr-note">${esc(item.note)}</small>` : ''}</td>
  <td>${item.status === 'Menunggu' ? `<button class="btn small" data-review-leave="${esc(item.id)}" data-result="Disetujui">Setujui</button> <button class="btn small danger" data-review-leave="${esc(item.id)}" data-result="Ditolak">Tolak</button>` : 'Selesai'}</td></tr>`
    )
    .join('')}</tbody></table></div></section>`
}

teamPage = function () {
  const tabs = ['Direktori', 'Kehadiran', 'Permintaan cuti']
  return (
    head(
      'Tim',
      'Direktori, kehadiran harian dan keputusan cuti untuk 10 anggota contoh.'
    ) +
    `<div class="tabbar" aria-label="Bagian tim">${tabs.map((tab) => `<button data-team-tab="${tab}" aria-pressed="${teamTab === tab}" class="${teamTab === tab ? 'active' : ''}">${tab}</button>`).join('')}</div>` +
    (teamTab === 'Direktori'
      ? directory()
      : teamTab === 'Kehadiran'
        ? attendance()
        : leaveBoard())
  )
}

document.addEventListener('input', (event) => {
  if (event.target.id !== 'directoryQuery') return
  const field = event.target
  directoryQuery = field.value
  const latest = document.createElement('template')
  latest.innerHTML = directory()
  const controls = field.closest('.directory-tools')
  const nextControls = latest.content.firstElementChild
  controls
    .querySelector('small')
    .replaceWith(nextControls.querySelector('small'))
  const oldClear = controls.querySelector('[data-dir-reset]')
  const nextClear = nextControls.querySelector('[data-dir-reset]')
  if (nextClear && !oldClear)
    controls.insertBefore(nextClear, controls.querySelector('small'))
  if (!nextClear && oldClear) oldClear.remove()
  controls.nextElementSibling.replaceWith(latest.content.lastElementChild)
})

document.addEventListener('change', (event) => {
  if (event.target.id !== 'directoryRole') return
  directoryRole = event.target.value
  render()
  document.getElementById('directoryRole').focus()
})

document.addEventListener('click', (event) => {
  if (event.target.closest('[data-dir-reset]')) {
    directoryQuery = directoryRole = ''
    render()
    document.getElementById('directoryQuery').focus()
    return
  }
  const control = event.target.closest('[data-review-leave]')
  if (!control) return
  const item = state.leave.find((row) => row.id === control.dataset.reviewLeave)
  if (!item || item.status !== 'Menunggu') return
  const decision = control.dataset.result
  if (!['Disetujui', 'Ditolak'].includes(decision)) return
  showModal(
    decision === 'Disetujui'
      ? 'Setujui permintaan cuti'
      : 'Tolak permintaan cuti',
    `<p>${esc(item.name)} · ${date(item.start)} – ${date(item.end)}</p>
    <form id="leaveDecisionForm" class="form" data-item="${esc(item.id)}" data-result="${decision}">
    <label>Catatan keputusan (opsional)<textarea name="note" maxlength="350"></textarea></label>
    <div class="form-actions"><button type="button" class="btn" data-close>Kembali</button>
    <button class="btn primary">Simpan keputusan</button></div></form>`
  )
})

document.addEventListener('submit', (event) => {
  const form = event.target
  if (form.id !== 'leaveDecisionForm') return
  event.preventDefault()
  const item = state.leave.find((record) => record.id === form.dataset.item)
  if (
    !item ||
    item.status !== 'Menunggu' ||
    !['Disetujui', 'Ditolak'].includes(form.dataset.result)
  )
    return
  item.status = form.dataset.result
  item.note = String(new FormData(form).get('note') || '').trim()
  item.decidedAt = new Date().toISOString()
  item.decidedBy = 'Admin demo'
  if (!trySaveDemo()) return
  closeModal()
  render()
  toast('Keputusan cuti tersimpan.')
})

const originalShowModal = showModal
showModal = function (title, body) {
  if (!document.querySelector('.modal')) previousFocus = document.activeElement
  originalShowModal(title, body)
  const dialog = document.querySelector('.modal')
  dialog.tabIndex = -1
  dialog.focus()
}
const originalCloseModal = closeModal
closeModal = function () {
  originalCloseModal()
  if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true })
  previousFocus = null
}
document.addEventListener('keydown', (event) => {
  const dialog = document.querySelector('.modal')
  if (!dialog || event.key !== 'Tab') return
  const items = [
    ...dialog.querySelectorAll(
      'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]'
    )
  ].filter((el) => el.getClientRects().length)
  if (!items.length) {
    event.preventDefault()
    return
  }
  const first = items[0],
    last = items[items.length - 1]
  if (
    event.shiftKey &&
    (document.activeElement === dialog || document.activeElement === first)
  ) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
})
if (startupNotice) toast(startupNotice)
