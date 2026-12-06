'use strict'

let purchasingTab = 'Minimum & target'
const purchaseTabs = ['Minimum & target', 'Pesanan maklon', 'Pemasok']
function buyingButton(label, action, id = '') {
  return `<button type="button" class="btn" data-buy="${esc(action)}" data-item="${esc(id)}">${esc(label)}</button>`
}
function purchasingPage() {
  const actions =
    purchasingTab === 'Pemasok'
      ? buyingButton('Tambah pemasok', 'supplier')
      : ''
  const tabs = purchaseTabs
    .map(
      (t) =>
        `<button data-buy-tab="${esc(t)}" class="${t === purchasingTab ? 'active' : ''}">${esc(t)}</button>`
    )
    .join('')
  let body
  if (purchasingTab === 'Pemasok') {
    body = state.suppliers
      .map(
        (s) =>
          `<article class="panel pad"><small>${esc(s.kind)}</small><h3>${esc(s.name)}</h3><p>${esc(s.goods || 'Barang belum diisi')}</p><p>PIC: ${esc(s.pic || '—')} · ${esc(s.city || '—')}<br>Kontak: ${esc(s.contact || '—')}<br>Waktu pasok: ${qtyFmt(s.days)} hari</p>${buyingButton('Edit pemasok', 'supplier', s.id)}</article>`
      )
      .join('')
  } else if (purchasingTab === 'Pesanan maklon') {
    body =
      state.purchaseOrders
        .map((po) => {
          const action =
            po.status === Procurement.pending
              ? buyingButton('Konfirmasi lokal', 'confirm', po.id)
              : po.status === Procurement.confirmed
                ? buyingButton('Catat penerimaan penuh', 'receive', po.id)
                : ''
          return `<article class="panel pad"><small>${esc(po.id)} · ${esc(po.status)}</small><h3>${esc(po.itemName)}</h3><p>${esc(po.supplierName)} · <b>${qtyFmt(po.qty)} ${esc(po.unit)}</b></p><p>Saat dihitung: saldo ${qtyFmt(po.balance)}, target ${qtyFmt(po.target)}, minimum gudang ${qtyFmt(po.floor)}.</p>${action}</article>`
        })
        .join('') ||
      '<p class="panel pad">Belum ada pesanan maklon. Pesanan terbentuk saat stok produk dengan target aktif turun di bawah 25% target.</p>'
  } else {
    body = state.stock
      .map((item) => {
        const supplier = state.suppliers.find((s) => s.id === item.supplierId)
        const gap = Math.max(0, item.min - item.qty)
        const target = item.salesTarget || 0
        const unit = esc(item.unit)
        const plan =
          item.category === 'Produk Jadi'
            ? `<p>Target penjualan 30 hari: <b>${qtyFmt(target)} ${unit}</b><br>${target ? 'Picu PO jika saldo &lt; ' + qtyFmt(target / 4) + ' ' + unit : 'Pesanan otomatis belum aktif'}</p>`
            : ''
        return `<article class="panel pad"><small>${esc(item.id)} · ${esc(item.category)}</small><h3>${esc(item.name)}</h3><p>Saldo <b>${qtyFmt(item.qty)} ${unit}</b> · Minimum <b>${qtyFmt(item.min)} ${unit}</b><br>${gap ? 'Kurang ' + qtyFmt(gap) + ' ' + unit + ' dari minimum' : 'Minimum terpenuhi'}</p>${plan}<p>Pemasok: ${esc(supplier?.name || 'Belum ditetapkan')}</p>${buyingButton('Atur stok', 'rule', item.id)}</article>`
      })
      .join('')
  }
  const note =
    purchasingTab === 'Pesanan maklon'
      ? '<div class="notice">Pesanan dibuat dan dikonfirmasi secara lokal. Stok bertambah saat penerimaan dicatat.</div>'
      : ''
  return (
    head(
      'Pengadaan',
      'Minimum gudang, pemasok, dan pesanan pabrik maklon',
      actions
    ) +
    `<div class="tabbar">${tabs}</div>${note}<div class="grid stock-grid procurement-list">${body}</div>`
  )
}
function supplierField(label, key, value, required = false) {
  return `<label>${esc(label)}<input name="${key}" maxlength="160" value="${esc(value)}" ${required ? 'required' : ''}></label>`
}
function supplierForm(id) {
  const s = state.suppliers.find((row) => row.id === id) || {}
  showModal(
    id ? 'Edit pemasok' : 'Tambah pemasok',
    `<form class="form" id="supplierEntry" data-id="${esc(id)}">
    ${supplierField('Nama pemasok', 'name', s.name, true)}
    <label>Jenis<select name="kind">${Procurement.kinds.map((k) => `<option ${s.kind === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label>
    ${supplierField('Barang atau layanan', 'goods', s.goods)}
    ${supplierField('Nama PIC', 'pic', s.pic)}${supplierField('Telepon atau email', 'contact', s.contact)}
    ${supplierField('Kota', 'city', s.city)}
    <label>Waktu pasok (hari)<input type="number" min="0" max="730" step="1" name="days" value="${esc(s.days ?? 0)}" required></label>
    <div class="form-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn primary">Simpan pemasok</button></div></form>`
  )
}
function purchaseRuleForm(id) {
  const item = state.stock.find((s) => s.id === id)
  if (!item) return
  const finished = item.category === 'Produk Jadi'
  const recent = Procurement.sales(state, item, dateAnchor)
  const suppliers = finished
    ? state.suppliers.filter((s) => s.kind === Procurement.kinds[0])
    : state.suppliers
  showModal(
    'Atur stok · ' + item.name,
    `<form class="form" id="purchaseRule" data-id="${esc(id)}">
    <label>Minimum di gudang (${esc(item.unit)})<input name="min" type="number" min="0" max="1000000000" step="${item.unit === 'kg' ? '0.001' : '1'}" required value="${esc(item.min)}"></label>
    ${
      finished
        ? `<label>Target penjualan 30 hari (${esc(item.unit)})<input name="salesTarget" type="number" min="0" max="1000000000" step="1" required value="${esc(item.salesTarget)}"></label>
    <small>Penjualan 30 hari hingga 6 Des 2026 (tanggal demo): ${qtyFmt(recent)} ${esc(item.unit)}, dari order dikirim atau selesai berdasarkan tanggal order.</small>
    ${buyingButton('Gunakan angka penjualan ini', 'use-sales', id)}<small>Target 0 menonaktifkan pesanan otomatis.</small>`
        : ''
    }
    <label>${finished ? 'Pabrik maklon' : 'Pemasok'}<select name="supplierId"><option value="">Belum ditetapkan</option>${suppliers.map((s) => `<option value="${esc(s.id)}" ${s.id === item.supplierId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
    <div class="form-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn primary">Simpan aturan</button></div></form>`
  )
}
function commitBuying(message) {
  saveDemoState(message)
  closeModal()
  render()
  toast(message)
}
document.addEventListener('click', (event) => {
  const tab = event.target.closest('[data-buy-tab]')
  if (tab) {
    purchasingTab = tab.dataset.buyTab
    render()
    return
  }
  const button = event.target.closest('[data-buy]')
  if (!button) return
  const { buy, item } = button.dataset
  if (buy === 'supplier') supplierForm(item)
  if (buy === 'rule') purchaseRuleForm(item)
  if (buy === 'use-sales') {
    const product = state.stock.find((s) => s.id === item)
    button.form.elements.salesTarget.value = Procurement.sales(
      state,
      product,
      dateAnchor
    )
  }
  if (buy === 'confirm' || buy === 'receive') {
    try {
      const po = Procurement.advance(
        state,
        item,
        buy,
        SaralieOperations.applyStockMovement
      )
      commitBuying(po.id + ' · ' + po.status)
    } catch (e) {
      if (e.name !== 'AbortError') toast(e.message)
    }
  }
})
document.addEventListener('submit', (event) => {
  const form = event.target
  if (!['supplierEntry', 'purchaseRule'].includes(form.id)) return
  event.preventDefault()
  const values = Object.fromEntries(new FormData(form))
  try {
    if (form.id === 'supplierEntry') {
      Procurement.saveSupplier(state, form.dataset.id, values)
      commitBuying('Data pemasok disimpan')
    } else {
      Procurement.saveRule(state, form.dataset.id, values)
      commitBuying('Aturan stok ' + form.dataset.id + ' disimpan')
    }
  } catch (e) {
    if (e.name !== 'AbortError') toast(e.message)
  }
})
