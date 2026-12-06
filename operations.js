/* Order, task kanban, and stock interactions loaded after shared app state and render modules. */
;(function () {
  'use strict'

  const taskColumns = ['Backlog', 'To do', 'Doing', 'Blocked', 'Done']
  const discreteUnits = new Set(['pcs', 'lembar', 'paket'])
  let taskStatusFilter = 'Semua'
  let stockSort = 'Nama'

  function nextOrderId(orders) {
    const used = new Set(orders.map((order) => order.id))
    let next =
      Math.max(
        26000,
        ...orders.map((order) => {
          const match = /^SO-(\d+)$/.exec(order.id)
          return match ? Number(match[1]) : 0
        })
      ) + 1
    let id
    do {
      id = `SO-${String(next++).padStart(5, '0')}`
    } while (used.has(id))
    return id
  }

  function nextTaskId(tasks) {
    const used = new Set(tasks.map((task) => task.id))
    let next =
      Math.max(
        0,
        ...tasks.map((task) => {
          const match = /^T-(\d+)$/.exec(task.id)
          return match ? Number(match[1]) : 0
        })
      ) + 1
    let id
    do {
      id = `T-${String(next++).padStart(2, '0')}`
    } while (used.has(id))
    return id
  }

  function filterTasks(tasks, status, assignee) {
    return tasks.filter(
      (task) =>
        (status === 'Semua' || task.status === status) &&
        (assignee === 'Semua' || task.assignee === assignee)
    )
  }

  function sortStock(items, mode) {
    return [...items].sort((a, b) => {
      if (mode === 'Rendah dahulu') {
        const lowOrder = Number(a.qty >= a.min) - Number(b.qty >= b.min)
        if (lowOrder) return lowOrder
      }
      return a.name.localeCompare(b.name, 'id')
    })
  }

  function lowStock(items) {
    return items.filter((item) => item.qty < item.min)
  }

  function applyStockMovement(model, values, today) {
    const item = model.stock.find((stock) => stock.id === values.item)
    const quantity = Number(values.qty)
    const reason = String(values.reason || '').trim()
    const type = values.type
    if (
      !item ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      !reason ||
      !['Masuk', 'Keluar', 'Penyesuaian +', 'Penyesuaian −'].includes(type)
    )
      return false
    if (discreteUnits.has(item.unit) && !Number.isSafeInteger(quantity))
      return false
    if (item.unit === 'kg') {
      const text = String(values.qty).trim()
      const scaled = quantity * 1000
      if (
        !/^\d+(?:\.\d{1,3})?$/.test(text) ||
        !Number.isSafeInteger(Math.round(scaled)) ||
        Math.abs(scaled - Math.round(scaled)) >
          Number.EPSILON * Math.max(1, Math.abs(scaled)) * 4
      )
        return false
    } else if (!Number.isSafeInteger(quantity)) return false

    const delta =
      type === 'Masuk' || type === 'Penyesuaian +' ? quantity : -quantity
    const balance = Number((item.qty + delta).toFixed(3))
    if (balance < 0) return false
    item.qty = balance
    item.moves ||= []
    item.moves.unshift({ date: today, type, qty: quantity, reason })
    return true
  }

  function setTaskStatus(model, id, status) {
    const task = model.tasks.find((item) => item.id === id)
    if (!task || !taskColumns.includes(status)) return false
    task.status = status
    return true
  }

  const api = (window.SaralieOperations = {
    nextOrderId,
    nextTaskId,
    filterTasks,
    filterOrders: filteredOrders,
    sortStock,
    lowStock,
    applyStockMovement,
    setTaskStatus
  })

  function filteredOrders() {
    return state.orders.filter(
      (order) =>
        (orderFilter === 'Semua' || order.source === orderFilter) &&
        (orderStatusFilter === 'Semua' ||
          (orderStatusFilter === 'Terbuka'
            ? !['Selesai', 'Dibatalkan'].includes(order.status)
            : order.status === orderStatusFilter)) &&
        (!orderLateOnly ||
          (!['Selesai', 'Dibatalkan'].includes(order.status) &&
            order.due < '2026-12-06')) &&
        (searchText === '' ||
          `${order.id} ${order.buyer} ${order.product}`
            .toLowerCase()
            .includes(searchText.toLowerCase()))
    )
  }

  function orderListMarkup() {
    const list = filteredOrders()
    return `${list.map((order) => `<tr><td data-label="No. order"><button class="link order-id" data-order="${esc(order.id)}">${esc(order.id)}</button></td><td data-label="Sumber">${esc(order.source)}</td><td data-label="Pemesan">${esc(order.buyer)}</td><td data-label="Jumlah">${qtyFmt(order.qty)} pcs</td><td data-label="Nilai pesanan">${money(order.total)}</td><td data-label="Tenggat">${date(order.due)}${!['Selesai', 'Dibatalkan'].includes(order.status) && order.due < '2026-12-06' ? `<div style="margin-top:4px">${badge('Terlambat')}</div>` : ''}</td><td data-label="Wilayah">${esc(order.region || '—')}</td><td data-label="Status">${badge(order.status)}</td><td data-label="Tindakan"><button class="btn small" data-order="${esc(order.id)}">Detail</button></td></tr>`).join('') || '<tr><td colspan="9"><div class="empty"><b>Tidak ada order yang cocok</b>Ubah kata kunci atau filter yang dipilih.</div></td></tr>'}`
  }

  function stockListMarkup() {
    const list = sortStock(
      state.stock.filter(
        (item) =>
          (stockCat === 'Stok rendah'
            ? item.qty < item.min
            : item.category === stockCat) &&
          (searchText === '' ||
            item.name.toLowerCase().includes(searchText.toLowerCase()))
      ),
      stockSort
    )
    return `${list.map((item) => `<article class="panel stock-card" data-stock="${esc(item.id)}"><div class="stock-card-top"><div><h3>${esc(item.name)}</h3><small>${esc(item.loc)}</small></div>${badge(item.qty < item.min ? 'Rendah' : 'Aman')}</div><div class="qty">${qtyFmt(item.qty)} <span style="font-size:13px;font-weight:550;color:var(--muted)">${esc(item.unit)}</span></div><small>Minimum ${qtyFmt(item.min)} ${esc(item.unit)}</small><div class="stock-meter"><i class="${item.qty < item.min ? 'low' : ''}" style="width:${Math.min(100, (item.qty / Math.max(item.min, 1)) * 70)}%"></i></div><button class="link" data-stock="${esc(item.id)}">Lihat mutasi →</button></article>`).join('') || '<div class="panel empty">Tidak ada item yang cocok dengan pencarian.</div>'}`
  }

  function ordersPageWithControls() {
    return `${head('Order', 'Daftar pesanan dari empat sumber pencatatan demo', '<button class="btn primary" data-action="new-order">＋ Order demo</button>')}<div class="panel pad"><div class="filters" style="margin-bottom:16px"><label class="search"><span>⌕</span><input id="searchInput" aria-label="Cari order" placeholder="Cari nomor atau label demo…" value="${esc(searchText)}"></label><select class="select" id="orderFilter" aria-label="Filter sumber order"><option value="Semua">Semua sumber</option>${['Customer', 'Affiliate', 'Butik', 'Distributor'].map((source) => `<option ${orderFilter === source ? 'selected' : ''}>${source}</option>`).join('')}</select><select class="select" id="orderStatusFilter" aria-label="Filter status order"><option>Semua</option><option ${orderStatusFilter === 'Terbuka' ? 'selected' : ''}>Terbuka</option>${statuses.map((status) => `<option ${orderStatusFilter === status ? 'selected' : ''}>${status}</option>`).join('')}</select><button class="btn small ${orderLateOnly ? 'primary' : ''}" id="lateOnly">${orderLateOnly ? '✓ Terlambat' : 'Terlambat'}</button><button class="link" id="clearOrderFilters">Reset filter</button><span id="orderCount" class="muted" style="font-size:12px">${filteredOrders().length} order cocok</span></div><div class="table-wrap"><table class="table"><thead><tr><th>No. order</th><th>Sumber</th><th>Pemesan demo</th><th>Jumlah</th><th>Nilai simulasi</th><th>Tenggat demo</th><th>Wilayah</th><th>Status</th><th>Aksi</th></tr></thead><tbody id="orderRows">${orderListMarkup()}</tbody></table></div></div><div class="notice" style="margin-top:14px">Status order berubah melalui detail; pembatalan meminta konfirmasi.</div>`
  }

  function tasksPageWithFilters() {
    const tasks = filterTasks(state.tasks, taskStatusFilter, taskFilter)
    return `${head('Tugas tim', 'Papan kerja terpisah dari status order. Perpindahan tugas tidak mengubah order.', '<button class="btn primary" data-action="new-task">＋ Tugas demo</button>')}<div class="filters" style="margin-bottom:14px"><select class="select" id="taskStatusFilter" aria-label="Filter status tugas"><option>Semua</option>${taskColumns.map((status) => `<option ${taskStatusFilter === status ? 'selected' : ''}>${status}</option>`).join('')}</select><select class="select" id="taskFilter" aria-label="Filter penanggung jawab"><option>Semua</option>${state.team.map((member) => `<option ${taskFilter === member.name ? 'selected' : ''}>${esc(member.name)}</option>`).join('')}</select><span class="muted" style="font-size:12px">${tasks.length} tugas cocok · seret kartu atau pilih status</span></div><div class="board">${taskColumns
      .map((status) => {
        const rows = tasks.filter((task) => task.status === status)
        return `<section class="column" data-column="${status}"><div class="colhead">${status}<span class="count">${rows.length}</span></div>${rows.map((task) => `<article class="task" draggable="true" data-task-card="${esc(task.id)}"><h3>${esc(task.title)}</h3><p>${esc(task.desc)}</p><div class="task-foot">${badge(task.priority)}<small>${esc(task.assignee.split(' ')[0])} · ${date(task.due)}</small></div>${task.order ? `<button class="link" style="margin-top:9px" data-order="${esc(task.order)}">Tautan ${esc(task.order)} →</button>` : ''}<div class="task-actions"><select class="select" style="width:100%;padding:6px 7px" aria-label="Ubah status ${esc(task.title)}" data-task-status="${esc(task.id)}">${taskColumns.map((value) => `<option ${task.status === value ? 'selected' : ''}>${value}</option>`).join('')}</select></div></article>`).join('') || '<div class="muted" style="font-size:11px;padding:10px 2px">Belum ada tugas.</div>'}</section>`
      })
      .join('')}</div>`
  }

  function stockPageWithControls() {
    const count = state.stock.filter(
      (item) =>
        (stockCat === 'Stok rendah'
          ? item.qty < item.min
          : item.category === stockCat) &&
        (searchText === '' ||
          item.name.toLowerCase().includes(searchText.toLowerCase()))
    ).length
    return `${head('Stok', 'Saldo simulasi produk jadi, bahan baku, dan kemasan', '<button class="btn primary" data-action="stock-move">＋ Catat mutasi</button><button class="btn" data-nav="Pengadaan">Minimum &amp; pengadaan</button>')}<div class="tabbar">${['Produk Jadi', 'Bahan Baku', 'Kemasan', 'Stok rendah'].map((category) => `<button data-stock-tab="${category}" class="${stockCat === category ? 'active' : ''}">${category}</button>`).join('')}</div><div class="filters" style="margin-bottom:15px"><label class="search"><span>⌕</span><input id="searchInput" aria-label="Cari stok" placeholder="Cari item stok…" value="${esc(searchText)}"></label><label class="muted" for="stockSort">Urutkan</label><select class="select" id="stockSort"><option ${stockSort === 'Nama' ? 'selected' : ''}>Nama</option><option ${stockSort === 'Rendah dahulu' ? 'selected' : ''}>Rendah dahulu</option></select><span id="stockCount" class="muted" style="font-size:12px">${count} item${stockCat === 'Stok rendah' ? ' di bawah minimum' : ''}</span></div><div class="grid stock-grid" id="stockCards">${stockListMarkup()}</div><div class="notice" style="margin-top:15px">Saldo ini hanya untuk demo, bukan stok fisik atau reservasi order.</div>`
  }

  function newOrderForm() {
    showModal(
      'Tambah order demo',
      `<form class="form" id="orderForm"><label>Sumber order<select name="source" required>${['Customer', 'Affiliate', 'Butik', 'Distributor'].map((source) => `<option>${source}</option>`).join('')}</select></label>${socialFields()}<label>Label pemesan demo<input name="buyer" required maxlength="80" placeholder="Contoh: Butik Demo Timur"></label><label>Wilayah (opsional)<select name="region"><option value="">Tidak ditentukan</option>${['Jakarta', 'Bandung', 'Surabaya', 'Yogyakarta'].map((region) => `<option>${region}</option>`).join('')}</select></label><label>Produk demo<input name="product" required maxlength="100" value="Sabun SARALIE 100 g"></label><div class="detail-grid"><label>Jumlah (pcs)<input name="qty" type="number" min="1" step="1" value="1" required></label><label>Harga simulasi per pcs (Rp)<input name="unitPrice" type="number" min="0" step="1" value="24000" required></label></div><label>Tenggat demo<input name="due" type="date" value="2026-12-10" required></label><label>Catatan internal demo<textarea name="note" maxlength="300" placeholder="Catatan fiktif"></textarea></label><div class="form-actions"><button class="btn" type="button" data-close>Batal</button><button class="btn primary">Simpan order demo</button></div></form>`
    )
  }

  function newTaskForm() {
    showModal(
      'Buat tugas demo',
      `<form class="form" id="taskForm"><label>Judul tugas<input name="title" required maxlength="120" placeholder="Mis. Cek label batch demo"></label><label>Deskripsi<textarea name="desc" maxlength="500" placeholder="Rincian tugas fiktif"></textarea></label><div class="detail-grid"><label>Prioritas<select name="priority"><option>Sedang</option><option>Tinggi</option><option>Rendah</option></select></label><label>Status<select name="status">${taskColumns.map((status) => `<option>${status}</option>`).join('')}</select></label></div><div class="detail-grid"><label>Penanggung jawab demo<select name="assignee">${state.team.map((member) => `<option>${esc(member.name)}</option>`).join('')}</select></label><label>Tenggat demo<input name="due" type="date" value="2026-12-10"></label></div><label>Tautan order (opsional)<select name="order"><option value="">Tidak ditautkan</option>${state.orders.map((order) => `<option value="${esc(order.id)}">${esc(order.id)}</option>`).join('')}</select></label><div class="form-actions"><button class="btn" type="button" data-close>Batal</button><button class="btn primary">Simpan tugas demo</button></div></form>`
    )
  }

  function stockMoveForm(id = '') {
    const selected =
      state.stock.find((item) => item.id === id) || state.stock[0]
    showModal(
      'Catat mutasi stok demo',
      `<form class="form" id="stockForm"><label>Item<select name="item">${state.stock.map((item) => `<option value="${esc(item.id)}" ${item.id === selected?.id ? 'selected' : ''}>${esc(item.name)} · saldo ${qtyFmt(item.qty)} ${esc(item.unit)}</option>`).join('')}</select></label><div class="detail-grid"><label>Jenis mutasi<select name="type"><option>Masuk</option><option>Keluar</option><option>Penyesuaian +</option><option>Penyesuaian −</option></select></label><label>Jumlah (<span id="movementUnit">${esc(selected?.unit || 'unit')}</span>)<input name="qty" type="number" min="0.001" step="any" required></label></div><label>Alasan demo (wajib)<input name="reason" required maxlength="160" placeholder="Mis. penerimaan stok contoh"></label><div class="form-actions"><button class="btn" type="button" data-close>Batal</button><button class="btn primary">Simpan mutasi</button></div></form>`
    )
  }

  function commit(message) {
    try {
      save()
      closeModal()
      render()
      toast(message)
      return true
    } catch (error) {
      if (error.name !== 'AbortError') throw error
      return false
    }
  }

  function submitOrder(form) {
    const data = new FormData(form)
    const buyer = String(data.get('buyer') || '').trim()
    const product = String(data.get('product') || '').trim()
    const quantity = Number(data.get('qty'))
    const unitPrice = Number(data.get('unitPrice'))
    const due = String(data.get('due') || '')
    const source = String(data.get('source') || '')
    const region = String(data.get('region') || '')
    if (
      !buyer ||
      !product ||
      !['Customer', 'Affiliate', 'Butik', 'Distributor'].includes(source) ||
      (region &&
        !['Jakarta', 'Bandung', 'Surabaya', 'Yogyakarta'].includes(region)) ||
      !Number.isSafeInteger(quantity) ||
      quantity <= 0 ||
      !Number.isSafeInteger(unitPrice) ||
      unitPrice < 0 ||
      !Number.isSafeInteger(quantity * unitPrice) ||
      !due
    ) {
      toast(
        'Lengkapi label demo, produk, jumlah, nilai, dan tenggat yang valid.'
      )
      return
    }
    let attribution
    try { attribution = SocialPO.tag(state.orders, '', data.get('socialChannel'), data.get('poReference')) }
    catch (error) { toast(error.message); return }
    state.orders.unshift({
      id: nextOrderId(state.orders),
      ...attribution,
      source,
      buyer,
      region,
      date: '2026-12-06',
      due,
      status: 'Baru',
      qty: quantity,
      total: quantity * unitPrice,
      product,
      note: String(data.get('note') || '').trim() || 'Order demo baru.'
    })
    commit('Order demo berhasil ditambahkan')
  }

  function submitTask(form) {
    const data = new FormData(form)
    const title = String(data.get('title') || '').trim()
    const order = String(data.get('order') || '')
    if (
      !title ||
      !taskColumns.includes(data.get('status')) ||
      !['Rendah', 'Sedang', 'Tinggi'].includes(data.get('priority')) ||
      !state.team.some((member) => member.name === data.get('assignee')) ||
      (order && !state.orders.some((item) => item.id === order))
    ) {
      toast('Judul tugas wajib diisi dan status harus dipilih.')
      return
    }
    state.tasks.unshift({
      id: nextTaskId(state.tasks),
      title,
      desc: String(data.get('desc') || '').trim(),
      status: data.get('status'),
      priority: data.get('priority'),
      assignee: data.get('assignee'),
      due: data.get('due') || '2026-12-10',
      order
    })
    commit('Tugas demo berhasil dibuat')
  }

  function submitStock(form) {
    const values = Object.fromEntries(new FormData(form).entries())
    if (!applyStockMovement(state, values, '2026-12-06')) {
      const item = state.stock.find((stock) => stock.id === values.item)
      toast(
        item && discreteUnits.has(item.unit)
          ? 'Periksa jumlah, satuan, alasan, dan saldo stok.'
          : 'Periksa jumlah, alasan, dan saldo stok. Bahan kg maksimal 3 angka desimal.'
      )
      return
    }
    commit('Mutasi stok demo tersimpan')
  }

  ordersPage = ordersPageWithControls
  tasksPage = tasksPageWithFilters
  stockPage = stockPageWithControls
  newOrder = newOrderForm
  newTask = newTaskForm
  stockMove = stockMoveForm

  document.addEventListener(
    'click',
    function (event) {
      const target = event.target.closest(
        '[data-action], #clearOrderFilters, #lateOnly, [data-stock-tab]'
      )
      if (!target) return
      if (target.id === 'clearOrderFilters') {
        event.preventDefault()
        event.stopImmediatePropagation()
        orderFilter = 'Semua'
        orderStatusFilter = 'Semua'
        orderLateOnly = false
        searchText = ''
        render()
        return
      }
      if (target.id === 'lateOnly') {
        event.preventDefault()
        event.stopImmediatePropagation()
        orderLateOnly = !orderLateOnly
        render()
        return
      }
      if (target.dataset.action === 'new-order') {
        event.preventDefault()
        event.stopImmediatePropagation()
        newOrderForm()
        return
      }
      if (target.dataset.action === 'new-task') {
        event.preventDefault()
        event.stopImmediatePropagation()
        newTaskForm()
        return
      }
      if (target.dataset.action === 'stock-move') {
        event.preventDefault()
        event.stopImmediatePropagation()
        stockMoveForm()
        return
      }
      if (target.dataset.stockTab) {
        event.preventDefault()
        event.stopImmediatePropagation()
        stockCat = target.dataset.stockTab
        searchText = ''
        render()
        return
      }
    },
    true
  )

  document.addEventListener(
    'change',
    function (event) {
      const target = event.target
      if (target.id === 'orderFilter' || target.id === 'orderStatusFilter') {
        event.stopImmediatePropagation()
        if (target.id === 'orderFilter') orderFilter = target.value
        else orderStatusFilter = target.value
        document.getElementById('orderRows').innerHTML = orderListMarkup()
        document.getElementById('orderCount').textContent =
          `${filteredOrders().length} order cocok`
        return
      }
      if (target.id === 'taskFilter' || target.id === 'taskStatusFilter') {
        event.stopImmediatePropagation()
        if (target.id === 'taskFilter') taskFilter = target.value
        else taskStatusFilter = target.value
        render()
        return
      }
      if (target.id === 'stockSort') {
        event.stopImmediatePropagation()
        stockSort = target.value
        document.getElementById('stockCards').innerHTML = stockListMarkup()
        return
      }
      if (target.name === 'item' && target.closest('#stockForm')) {
        event.stopImmediatePropagation()
        const item = state.stock.find((stock) => stock.id === target.value)
        document.getElementById('movementUnit').textContent =
          item?.unit || 'unit'
        return
      }
      if (target.dataset.taskStatus) {
        event.stopImmediatePropagation()
        if (setTaskStatus(state, target.dataset.taskStatus, target.value))
          commit('Status tugas diperbarui')
      }
    },
    true
  )

  document.addEventListener(
    'input',
    function (event) {
      if (event.target.id !== 'searchInput') return
      event.stopImmediatePropagation()
      searchText = event.target.value
      if (page === 'Order') {
        document.getElementById('orderRows').innerHTML = orderListMarkup()
        document.getElementById('orderCount').textContent =
          `${filteredOrders().length} order cocok`
      } else if (page === 'Stok') {
        document.getElementById('stockCards').innerHTML = stockListMarkup()
        const count = state.stock.filter(
          (item) =>
            (stockCat === 'Stok rendah'
              ? item.qty < item.min
              : item.category === stockCat) &&
            item.name.toLowerCase().includes(searchText.toLowerCase())
        ).length
        document.getElementById('stockCount').textContent =
          `${count} item${stockCat === 'Stok rendah' ? ' di bawah minimum' : ''}`
      }
    },
    true
  )

  document.addEventListener(
    'submit',
    function (event) {
      if (!['orderForm', 'taskForm', 'stockForm'].includes(event.target.id))
        return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (event.target.id === 'orderForm') submitOrder(event.target)
      else if (event.target.id === 'taskForm') submitTask(event.target)
      else submitStock(event.target)
    },
    true
  )

  document.addEventListener(
    'drop',
    function (event) {
      const column = event.target.closest('[data-column]')
      if (!column) return
      event.preventDefault()
      event.stopImmediatePropagation()
      column.classList.remove('over')
      const id = event.dataTransfer.getData('text/plain')
      if (setTaskStatus(state, id, column.dataset.column))
        commit('Tugas dipindahkan ke ' + column.dataset.column)
    },
    true
  )
})()
