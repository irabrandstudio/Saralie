'use strict'

const Procurement = (() => {
  const kinds = ['Pabrik maklon', 'Bahan baku', 'Kemasan']
  const pending = 'Menunggu konfirmasi'
  const confirmed = 'Dikonfirmasi lokal'
  function defaults(model) {
    if (!Array.isArray(model.suppliers)) {
      model.suppliers = [
        {
          id: 'SUP-01',
          name: 'Maklon Sabun Demo',
          kind: kinds[0],
          goods: 'Produksi sabun batang',
          pic: 'Rani Demo',
          contact: 'produksi@example.invalid',
          city: 'Bandung',
          days: 14
        },
        {
          id: 'SUP-02',
          name: 'Pemasok Bahan Demo',
          kind: kinds[1],
          goods: 'Basis sabun, minyak dan pewangi',
          pic: 'Ari Demo',
          contact: 'bahan@example.invalid',
          city: 'Bogor',
          days: 5
        },
        {
          id: 'SUP-03',
          name: 'Pemasok Kemasan Demo',
          kind: kinds[2],
          goods: 'Kotak, label dan kertas',
          pic: 'Tia Demo',
          contact: 'kemasan@example.invalid',
          city: 'Bekasi',
          days: 7
        }
      ]
    }
    if (!Array.isArray(model.purchaseOrders)) model.purchaseOrders = []
    for (const item of model.stock) {
      if (item.supplierId === undefined)
        item.supplierId =
          {
            'Produk Jadi': 'SUP-01',
            'Bahan Baku': 'SUP-02',
            Kemasan: 'SUP-03'
          }[item.category] || ''
      if (item.salesTarget === undefined)
        item.salesTarget = item.id === 'FG01' ? 160 : 0
    }
  }
  function sales(model, item, asOf) {
    const end = Date.parse(asOf + 'T00:00:00Z')
    const start = end - 29 * 86400000
    return model.orders.reduce((sum, order) => {
      const day = Date.parse(order.date + 'T00:00:00Z')
      const match =
        order.product.trim().toLowerCase() === item.name.trim().toLowerCase()
      return match &&
        ['Dikirim', 'Selesai'].includes(order.status) &&
        day >= start &&
        day <= end
        ? sum + Number(order.qty)
        : sum
    }, 0)
  }
  function saveRule(model, itemId, values) {
    const item = model.stock.find((s) => s.id === itemId)
    if (!item) throw Error('Barang tidak ditemukan.')
    const min = Number(values.min)
    if (
      String(values.min ?? '').trim() === '' ||
      !Number.isFinite(min) ||
      min < 0 ||
      min > 1e9 ||
      (item.unit === 'kg'
        ? Math.abs(min * 1000 - Math.round(min * 1000)) > 1e-6
        : !Number.isInteger(min))
    )
      throw Error('Periksa minimum gudang dan satuan barang.')
    const finished = item.category === 'Produk Jadi'
    const target = finished ? Number(values.salesTarget) : 0
    if (!Number.isSafeInteger(target) || target < 0 || target > 1e9)
      throw Error('Target harus jumlah bulat dari 0 sampai 1 miliar.')
    const supplier = model.suppliers.find((s) => s.id === values.supplierId)
    if (values.supplierId && !supplier) throw Error('Pemasok tidak ditemukan.')
    if (target && supplier?.kind !== kinds[0])
      throw Error('Pilih pabrik maklon untuk target produk jadi.')
    Object.assign(item, {
      min,
      salesTarget: target,
      supplierId: values.supplierId || ''
    })
  }
  function saveSupplier(model, id, fields) {
    const clean = {}
    for (const k of ['name', 'goods', 'pic', 'contact', 'city', 'kind'])
      clean[k] = String(fields[k] || '')
        .trim()
        .slice(0, 160)
    clean.days = Number(fields.days)
    if (
      !clean.name ||
      !kinds.includes(clean.kind) ||
      !Number.isInteger(clean.days) ||
      clean.days < 0 ||
      clean.days > 730
    )
      throw Error('Lengkapi nama, jenis, dan waktu pasok yang valid.')
    if (
      model.suppliers.some(
        (s) => s.id !== id && s.name.toLowerCase() === clean.name.toLowerCase()
      )
    )
      throw Error('Nama pemasok ini sudah terdaftar.')
    if (id) {
      const supplier = model.suppliers.find((s) => s.id === id)
      if (!supplier) throw Error('Pemasok tidak ditemukan.')
      if (
        clean.kind !== kinds[0] &&
        model.stock.some((s) => s.supplierId === id && s.salesTarget > 0)
      )
        throw Error('Pemasok masih ditunjuk sebagai maklon pada target produk.')
      Object.assign(supplier, clean)
    } else model.suppliers.push({ id: crypto.randomUUID(), ...clean })
  }
  function reconcile(model, at = new Date().toISOString()) {
    const changes = []
    for (const item of model.stock) {
      if (item.category !== 'Produk Jadi') continue
      const open = model.purchaseOrders.find(
        (po) =>
          po.itemId === item.id && [pending, confirmed].includes(po.status)
      )
      if (open?.status === confirmed) continue
      const supplier = model.suppliers.find(
        (s) => s.id === item.supplierId && s.kind === kinds[0]
      )
      if (!supplier || !item.salesTarget || item.qty * 4 >= item.salesTarget) {
        if (open) {
          Object.assign(open, { status: 'Ditutup otomatis', updatedAt: at })
          changes.push(open.id + ' ditutup karena aturan tidak lagi terpenuhi')
        }
        continue
      }
      // Top up to the larger of the sales plan and the warehouse floor.
      const qty = Math.ceil(Math.max(item.salesTarget, item.min) - item.qty)
      if (
        open &&
        open.qty === qty &&
        open.supplierId === supplier.id &&
        open.target === item.salesTarget &&
        open.balance === item.qty &&
        open.floor === item.min
      )
        continue
      const details = {
        itemId: item.id,
        itemName: item.name,
        unit: item.unit,
        supplierId: supplier.id,
        supplierName: supplier.name,
        target: item.salesTarget,
        floor: item.min,
        balance: item.qty,
        qty,
        updatedAt: at
      }
      if (open) {
        Object.assign(open, details)
        changes.push(open.id + ' diperbarui')
      } else {
        const next =
          model.purchaseOrders.reduce(
            (n, p) => Math.max(n, Number(p.id.split('-')[1]) || 0),
            0
          ) + 1
        const id = 'PO-' + String(next).padStart(4, '0')
        model.purchaseOrders.unshift({
          id,
          ...details,
          status: pending,
          createdAt: at
        })
        changes.push(id + ' dibuat untuk ' + supplier.name)
      }
    }
    return changes
  }
  function advance(
    model,
    id,
    action,
    applyMovement,
    at = new Date().toISOString()
  ) {
    const po = model.purchaseOrders.find((p) => p.id === id)
    if (po?.status === pending && action === 'confirm') {
      po.status = confirmed
    } else if (po?.status === confirmed && action === 'receive') {
      const valid = applyMovement(
        model,
        {
          item: po.itemId,
          qty: po.qty,
          type: 'Masuk',
          reason: 'Penerimaan penuh ' + po.id + ' dari ' + po.supplierName
        },
        at.slice(0, 10)
      )
      if (!valid) throw Error('Jumlah atau barang penerimaan tidak valid.')
      po.status = 'Diterima'
    } else throw Error('Pesanan sudah diproses atau tindakan belum tersedia.')
    po.updatedAt = at
    return po
  }
  return {
    kinds,
    pending,
    confirmed,
    defaults,
    sales,
    saveRule,
    saveSupplier,
    reconcile,
    advance
  }
})()
if (typeof module !== 'undefined' && module.exports)
  module.exports = Procurement
