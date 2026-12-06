'use strict'

const SocialPO = (() => {
  const common = [
    'Instagram',
    'TikTok',
    'WhatsApp',
    'Facebook',
    'Offline / langsung'
  ]
  const unknown = 'Belum dicatat'
  const statuses = [
    'Baru',
    'Dikonfirmasi',
    'Disiapkan',
    'Dikirim',
    'Selesai',
    'Dibatalkan'
  ]
  function channel(raw) {
    const name = String(raw || '')
      .trim()
      .replace(/\s+/g, ' ')
    if (!name) return unknown
    const aliases = {
      ig: 'Instagram',
      wa: 'WhatsApp',
      fb: 'Facebook',
      'tik tok': 'TikTok',
      'tiktok shop': 'TikTok',
      'whatsapp business': 'WhatsApp'
    }
    return (
      common.find((c) => c.toLowerCase() === name.toLowerCase()) ||
      aliases[name.toLowerCase()] ||
      name
    )
  }
  function tag(orders, id, rawChannel, rawRef) {
    const name = channel(rawChannel),
      ref = String(rawRef || '').trim()
    if (name.length > 60 || ref.length > 100)
      throw Error('Kanal atau nomor PO terlalu panjang.')
    if (ref && name === unknown) throw Error('Isi kanal untuk nomor PO ini.')
    if (
      ref &&
      orders.some(
        (o) =>
          o.id !== id &&
          channel(o.socialChannel).toLowerCase() === name.toLowerCase() &&
          (o.poReference || '').trim().toLowerCase() === ref.toLowerCase()
      )
    )
      throw Error('Nomor PO tersebut sudah ada pada kanal yang sama.')
    return { socialChannel: name, poReference: ref }
  }
  function summarize(orders, from = '', until = '') {
    const groups = new Map()
    for (const o of orders) {
      if ((from && o.date < from) || (until && o.date > until)) continue
      const name = channel(o.socialChannel)
      const key = name.toLowerCase()
      if (!groups.has(key))
        groups.set(key, {
          name,
          count: 0,
          done: 0,
          revenue: 0,
          openValue: 0,
          cancelled: 0
        })
      const row = groups.get(key)
      if (o.status === 'Dibatalkan') {
        row.cancelled++
        continue
      }
      row.count++
      if (o.status === 'Selesai') {
        row.done++
        row.revenue += o.total
      } else row.openValue += o.total
    }
    return [...groups.values()].sort(
      (a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name, 'id')
    )
  }
  function csvRows(input) {
    const data = input.replace(/^\uFEFF/, '').trim()
    const rows = []
    let row = [],
      field = '',
      quoted = false
    for (let i = 0; i < data.length; i++) {
      const c = data[i]
      if (c === '"') {
        if (quoted && data[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = !quoted
      } else if (!quoted && c === ',') {
        row.push(field.trim())
        field = ''
      } else if (!quoted && c === '\n') {
        row.push(field.trim())
        rows.push(row)
        row = []
        field = ''
      } else field += c
    }
    if (quoted) throw Error('Tanda kutip dalam CSV belum ditutup.')
    row.push(field.trim())
    rows.push(row)
    return rows.filter((r) => r.some(Boolean))
  }
  const header =
    'kanal,nomor_po,tanggal,status,produk,jumlah,nilai_total,sumber'
  function prepareImport(existing, input, nextId) {
    const [first, ...rows] = csvRows(input)
    if (
      (first || []).join(',').toLowerCase() !== header ||
      !rows.length ||
      rows.length > 2000
    )
      throw Error(
        'Gunakan header contoh dan 1–2.000 baris. Satu baris untuk satu PO satu produk.'
      )
    const all = [...existing],
      fresh = []
    let skipped = 0
    rows.forEach((r, i) => {
      const [raw, ref, day, status, product, qtyText, totalText, source] = r
      const qty = Number(qtyText),
        total = Number(totalText)
      const stamp = Date.parse(day + 'T00:00:00Z')
      if (
        r.length !== 8 ||
        !raw ||
        !ref ||
        !product ||
        product.length > 100 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
        !Number.isFinite(stamp) ||
        new Date(stamp).toISOString().slice(0, 10) !== day ||
        !statuses.includes(status) ||
        !/^\d+$/.test(qtyText) ||
        !Number.isSafeInteger(qty) ||
        qty < 1 ||
        !/^\d+$/.test(totalText) ||
        !Number.isSafeInteger(total) ||
        !['Customer', 'Affiliate', 'Butik', 'Distributor'].includes(source)
      )
        throw Error(
          'Periksa tanggal, jumlah, nilai rupiah, status, dan sumber pada baris ' +
            (i + 2) +
            '.'
        )
      const name = channel(raw)
      const match = all.find(
        (o) =>
          channel(o.socialChannel).toLowerCase() === name.toLowerCase() &&
          (o.poReference || '').toLowerCase() === ref.toLowerCase()
      )
      if (match) {
        if (
          match.total !== total ||
          match.qty !== qty ||
          match.product !== product ||
          match.date !== day ||
          match.source !== source
        )
          throw Error(
            'Baris ' +
              (i + 2) +
              ': nomor PO sama dengan isi berbeda. Periksa sebelum impor.'
          )
        skipped++
        return
      }
      const id = nextId(all)
      const order = {
        id,
        ...tag(all, id, name, ref),
        date: day,
        due: day,
        status,
        product,
        qty,
        total,
        source,
        buyer: 'PO ' + ref,
        region: '',
        note: 'Impor CSV lokal. Tenggat awal mengikuti tanggal order.'
      }
      fresh.push(order)
      all.push(order)
    })
    return { fresh, skipped }
  }
  return { common, unknown, header, channel, tag, summarize, prepareImport }
})()
if (typeof module !== 'undefined' && module.exports) module.exports = SocialPO

function socialFields(o = {}) {
  return `<label>Kanal asal penjualan<input name="socialChannel" list="socialNames" maxlength="60" placeholder="Mis. Instagram" value="${esc(o.socialChannel || '')}"><datalist id="socialNames">${SocialPO.common.map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist></label>
  <label>Nomor PO dari kanal (opsional)<input name="poReference" maxlength="100" value="${esc(o.poReference || '')}" placeholder="Contoh: IG-DEMO-01"></label>`
}
let salesFrom = '',
  salesUntil = '',
  salesSelected = null
function socialSalesPage() {
  const groups = SocialPO.summarize(state.orders, salesFrom, salesUntil)
  const total = groups.reduce((v, g) => v + g.revenue, 0)
  const cards = groups
    .map(
      (g) =>
        `<article class="panel pad"><small>${esc(g.name)}</small><h3>${money(g.revenue)}</h3><p>${g.done} PO selesai dari ${g.count} PO aktif atau selesai.<br>Dalam proses: ${money(g.openValue)} · Dibatalkan: ${g.cancelled}</p><button class="btn" data-sales-group="${esc(g.name)}">Lihat PO</button></article>`
    )
    .join('')
  const orders =
    salesSelected === null
      ? []
      : state.orders.filter(
          (o) =>
            SocialPO.channel(o.socialChannel).toLowerCase() ===
              salesSelected.toLowerCase() &&
            (!salesFrom || o.date >= salesFrom) &&
            (!salesUntil || o.date <= salesUntil)
        )
  const refs = orders
    .map(
      (o) =>
        `<div class="mini-row"><button class="btn" data-order="${esc(o.id)}">${esc(o.poReference || o.id)}</button><span>${esc(o.status)} · ${money(o.total)}</span><button class="btn" data-tag-order="${esc(o.id)}">Edit kanal</button></div>`
    )
    .join('')
  return (
    head(
      'Omzet per kanal',
      'PO penjualan pelanggan menurut kanal asal',
      '<button class="btn primary" data-social-import>Impor PO dari CSV</button>'
    ) +
    `<form class="filters" id="socialPeriod"><label>Dari <input class="select" name="from" type="date" value="${esc(salesFrom)}"></label><label>Sampai <input class="select" name="until" type="date" value="${esc(salesUntil)}"></label><button class="btn">Terapkan</button></form>
    <div class="notice">Omzet bruto order selesai: <b>${money(total)}</b>. Periode mengikuti tanggal order. Pesanan terbuka tampil terpisah. Retur, biaya platform dan pembayaran belum direkonsiliasi.</div>
    <div class="grid stock-grid procurement-list">${cards || '<p>Belum ada order pada periode ini.</p>'}</div>
    ${salesSelected === null ? '' : `<section class="panel pad"><h2>PO · ${esc(salesSelected)}</h2>${refs || '<p>Tidak ada PO pada periode ini.</p>'}</section>`}`
  )
}
if (typeof document !== 'undefined') {
  document.addEventListener('click', (event) => {
    const button = event.target.closest(
      '[data-sales-group],[data-tag-order],[data-social-import]'
    )
    if (!button) return
    if (button.hasAttribute('data-sales-group')) {
      salesSelected = button.dataset.salesGroup
      render()
      document
        .querySelector('#main section:last-child')
        ?.scrollIntoView({ block: 'nearest' })
      return
    }
    if (button.hasAttribute('data-tag-order')) {
      const o = state.orders.find((v) => v.id === button.dataset.tagOrder)
      if (o)
        showModal(
          'Kanal penjualan · ' + o.id,
          `<form class="form" id="socialTag" data-id="${esc(o.id)}">${socialFields(o)}<button class="btn primary">Simpan kanal</button></form>`
        )
      return
    }
    showModal(
      'Impor PO penjualan',
      `<form class="form" id="socialImport"><p>Tempel CSV atau pilih berkas. Satu baris per PO satu produk. Nomor PO yang sama di kanal yang sama hanya dihitung sekali. Impor hanya menambah PO baru dan mempertahankan status PO yang sudah tersimpan.</p><label>Berkas CSV<input name="file" type="file" accept=".csv,text/csv"></label><label>Isi CSV<textarea name="csv" rows="5" placeholder="${esc(SocialPO.header)}"></textarea></label><small>Format contoh<br>${esc(SocialPO.header)}<br>Instagram,IG-DEMO-01,2026-12-06,Selesai,Sabun SARALIE 100 g,2,98000,Customer</small><button class="btn primary">Impor ke demo lokal</button></form>`
    )
  })
  document.addEventListener('submit', async (event) => {
    const form = event.target
    if (!['socialTag', 'socialImport', 'socialPeriod'].includes(form.id)) return
    event.preventDefault()
    try {
      if (form.id === 'socialPeriod') {
        const from = form.elements.from.value,
          until = form.elements.until.value
        if (from && until && from > until)
          throw Error('Tanggal awal melewati tanggal akhir.')
        salesFrom = from
        salesUntil = until
        render()
        return
      }
      if (form.id === 'socialTag') {
        const o = state.orders.find((v) => v.id === form.dataset.id)
        Object.assign(
          o,
          SocialPO.tag(
            state.orders,
            o.id,
            form.elements.socialChannel.value,
            form.elements.poReference.value
          )
        )
        commitBuying('Kanal penjualan ' + o.id + ' disimpan')
        return
      }
      const file = form.elements.file.files[0]
      if (file && file.size > 2e6) throw Error('Ukuran maksimum CSV 2 MB.')
      const csv = file ? await file.text() : form.elements.csv.value
      const { fresh, skipped } = SocialPO.prepareImport(
        state.orders,
        csv,
        SaralieOperations.nextOrderId
      )
      const msg = fresh.length + ' PO baru, ' + skipped + ' sudah tercatat.'
      if (!fresh.length) {
        closeModal()
        toast(msg)
        return
      }
      state.orders.unshift(...fresh)
      commitBuying(msg)
    } catch (e) {
      if (e.name !== 'AbortError') toast(e.message)
    }
  })
}
