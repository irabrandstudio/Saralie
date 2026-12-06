'use strict'
;(function () {
  const DB_VERSION = 1
  const LIMIT = 5 * 1024 * 1024
  const statuses = ['Baru', 'Ditinjau', 'Dihubungi', 'Diterima', 'Ditolak']
  const params = new URLSearchParams(location.search)
  const qa = params.get('qa')
  const access = window.SaralieAccess
  const appKey = access?.production()
    ? `user-${encodeURIComponent(access.id)}`
    : ['1', 'manager'].includes(qa)
      ? `saralie-local-qa-${qa}-v1`
      : 'saralie-local-demo-v1'
  const dbName = `saralie-applicants-${appKey}`
  let db,
    unlockPassphrase,
    people = [],
    filter = ''
  let revisions = new Map()

  function escapeHtml(value) {
    return String(value ?? '').replace(
      /[&<>"']/g,
      (c) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;'
        })[c]
    )
  }
  function validateApplicant(input) {
    const data = Object.fromEntries(
      ['name', 'contact', 'channel', 'handle', 'status', 'notes'].map((k) => [
        k,
        String(input[k] || '').trim()
      ])
    )
    if (!data.name) throw new Error('Nama pelamar wajib diisi.')
    if (
      data.name.length > 120 ||
      data.contact.length > 180 ||
      data.channel.length > 80 ||
      data.handle.length > 120 ||
      data.notes.length > 1000
    )
      throw new Error('Ada isian yang melewati batas panjang.')
    if (!data.contact || !data.channel || !data.handle)
      throw new Error('Kontak, kanal, dan handle wajib diisi.')
    if (!statuses.includes(data.status))
      throw new Error('Pilih status pelamar yang tersedia.')
    return data
  }
  async function validatePdf(file) {
    if (!file || !Number.isSafeInteger(file.size) || file.size < 8)
      throw new Error('Pilih file CV PDF yang valid.')
    if (file.size > LIMIT) throw new Error('Ukuran CV maksimal 5 MB.')
    const header = new Uint8Array(await file.slice(0, 5).arrayBuffer())
    if (
      header.length !== 5 ||
      header[0] !== 37 ||
      header[1] !== 80 ||
      header[2] !== 68 ||
      header[3] !== 70 ||
      header[4] !== 45
    )
      throw new Error('Isi file tidak memiliki header PDF yang valid.')
    return file
  }
  function bytesToBase64(bytes) {
    let binary = ''
    for (let i = 0; i < bytes.length; i += 0x8000)
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return btoa(binary)
  }
  function base64ToBytes(text) {
    const binary = atob(text)
    return Uint8Array.from(binary, (c) => c.charCodeAt(0))
  }
  async function deriveKey(passphrase, salt) {
    if (typeof passphrase !== 'string' || passphrase.length < 12)
      throw new Error('Sandi enkripsi minimal 12 karakter.')
    const material = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(passphrase),
      'PBKDF2',
      false,
      ['deriveKey']
    )
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    )
  }
  async function encryptRecord(data, passphrase) {
    const salt = crypto.getRandomValues(new Uint8Array(16)),
      iv = crypto.getRandomValues(new Uint8Array(12))
    const key = await deriveKey(passphrase, salt)
    const cipher = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      new TextEncoder().encode(JSON.stringify(data))
    )
    return {
      id: data.id || 'test',
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      cipher: bytesToBase64(new Uint8Array(cipher))
    }
  }
  async function decryptRecord(record, passphrase) {
    const key = await deriveKey(passphrase, base64ToBytes(record.salt))
    const raw = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(record.iv) },
      key,
      base64ToBytes(record.cipher)
    )
    return JSON.parse(new TextDecoder().decode(raw))
  }
  function openDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, DB_VERSION)
      request.onupgradeneeded = () => {
        const database = request.result
        if (!database.objectStoreNames.contains('records'))
          database.createObjectStore('records', { keyPath: 'id' })
        if (!database.objectStoreNames.contains('meta'))
          database.createObjectStore('meta', { keyPath: 'key' })
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () =>
        reject(
          request.error || new Error('Penyimpanan lokal tidak dapat dibuka.')
        )
      request.onblocked = () =>
        reject(new Error('Tutup tab SARALIE lain, lalu coba lagi.'))
    })
  }
  function requestResult(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }
  async function allRecords() {
    return requestResult(
      db.transaction('records').objectStore('records').getAll()
    )
  }
  async function loadAll(passphrase) {
    db = db || (await openDb())
    if (passphrase.length < 12) throw Error('Sandi minimal 12 karakter.')
    const records = await allRecords()
    const decoded = []
    for (const record of records)
      decoded.push(await decryptRecord(record, passphrase))
    // Create a single key verifier even for empty archives opened by different tabs.
    const proposed = await encryptRecord({ id: 'archive' }, passphrase)
    const verifier = await new Promise((resolve, reject) => {
      const tx = db.transaction('meta', 'readwrite')
      const store = tx.objectStore('meta')
      const lookup = store.get('verifier')
      let selected
      lookup.onsuccess = () => {
        selected = lookup.result?.value || proposed
        if (!lookup.result) store.add({ key: 'verifier', value: proposed })
      }
      tx.oncomplete = () => resolve(selected)
      tx.onabort = tx.onerror = () =>
        reject(tx.error || Error('Gagal membuka arsip.'))
    })
    await decryptRecord(verifier, passphrase)
    unlockPassphrase = passphrase
    revisions = new Map(records.map((record) => [record.id, record.cipher]))
    people = decoded.sort((a, b) => a.name.localeCompare(b.name, 'id'))
  }
  async function writeRecord(data) {
    const record = await encryptRecord(data, unlockPassphrase)
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('records', 'readwrite')
      const store = transaction.objectStore('records')
      const check = store.get(record.id)
      let conflict = false
      check.onsuccess = () => {
        if (check.result?.cipher !== revisions.get(record.id)) {
          conflict = true
          transaction.abort()
        } else store.put(record)
      }
      transaction.oncomplete = () => {
        revisions.set(record.id, record.cipher)
        resolve()
      }
      transaction.onerror = transaction.onabort = () =>
        reject(
          conflict
            ? Error(
                'Pelamar telah diperbarui. Buka kembali arsip untuk memuat versi terbaru.'
              )
            : transaction.error ||
                Error('Gagal menyimpan. Data lama tetap tersimpan.')
        )
    })
  }
  async function saveApplicant(data, file, existingId) {
    const clean = validateApplicant(data)
    if (!unlockPassphrase || !db)
      throw new Error('Buka penyimpanan dengan sandi enkripsi terlebih dahulu.')
    const old = people.find((p) => p.id === existingId)
    let cv = old?.cv || null
    if (file && file.size) {
      await validatePdf(file)
      cv = {
        name: String(file.name || 'cv.pdf')
          .replace(/[\\/:*?"<>|\x00-\x1f]/g, '_')
          .slice(0, 120),
        type: 'application/pdf',
        data: bytesToBase64(new Uint8Array(await file.arrayBuffer()))
      }
    }
    const saved = {
      ...clean,
      id: old?.id || crypto.randomUUID(),
      cv,
      updatedAt: new Date().toISOString()
    }
    await writeRecord(saved)
    people = [...people.filter((p) => p.id !== saved.id), saved].sort((a, b) =>
      a.name.localeCompare(b.name, 'id')
    )
    return saved
  }
  async function removeCv(id) {
    const old = people.find((p) => p.id === id)
    if (!old) throw new Error('Pelamar tidak ditemukan.')
    await writeRecord({ ...old, cv: null, updatedAt: new Date().toISOString() })
    people = people.map((p) => (p.id === id ? { ...p, cv: null } : p))
  }
  async function downloadCv(id) {
    const person = people.find((p) => p.id === id)
    if (!person?.cv) throw new Error('CV belum tersedia.')
    const url = URL.createObjectURL(
      new Blob([base64ToBytes(person.cv.data)], { type: 'application/pdf' })
    )
    const link = document.createElement('a')
    link.href = url
    link.download = /\.pdf$/i.test(person.cv.name)
      ? person.cv.name
      : person.cv.name + '.pdf'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function filteredPeople() {
    const q = filter.trim().toLocaleLowerCase('id-ID')
    return people.filter(
      (p) =>
        !q ||
        [p.name, p.contact, p.channel, p.handle, p.status, p.notes]
          .join(' ')
          .toLocaleLowerCase('id-ID')
          .includes(q)
    )
  }
  function listMarkup() {
    const list = filteredPeople()
    if (!list.length)
      return '<p class="muted">Belum ada pelamar yang cocok.</p>'
    return `<div class="table-wrap"><table class="table"><thead><tr><th>Nama</th><th>Kontak</th><th>Kanal / handle</th><th>Status</th><th>Catatan</th><th>CV</th><th>Aksi</th></tr></thead><tbody>${list.map(personRow).join('')}</tbody></table></div>`
  }
  function personRow(p) {
    return `<tr><td>${escapeHtml(p.name)}</td><td>${escapeHtml(p.contact)}</td><td>${escapeHtml(p.channel)} · ${escapeHtml(p.handle)}</td><td>${escapeHtml(p.status)}</td><td>${escapeHtml(p.notes || '—')}</td><td>${p.cv ? escapeHtml(p.cv.name) : 'Belum ada'}</td><td><button type="button" class="btn" data-app-edit="${escapeHtml(p.id)}">Edit</button> ${p.cv ? `<button type="button" class="btn" data-app-download="${escapeHtml(p.id)}">Unduh CV</button><button type="button" class="btn" data-app-remove-cv="${escapeHtml(p.id)}">Hapus CV</button>` : ''}</td></tr>`
  }
  function paintList() {
    const target = document.getElementById('applicantList')
    if (target) target.innerHTML = listMarkup()
    const lock = document.getElementById('applicantLock')
    if (lock) lock.hidden = !unlockPassphrase
    const count = document.getElementById('applicantCount')
    if (count) count.textContent = `${people.length} pelamar tersimpan`
    const sample = document.getElementById('applicantSeed')
    if (sample) sample.hidden = people.length > 0
  }
  function showMessage(message, isError = false) {
    const node = document.getElementById('applicantMessage')
    if (node) {
      node.textContent = message
      node.className = isError ? 'notice danger' : 'notice'
    }
  }
  function formMarkup(person = {}) {
    return `<form id="applicantForm" class="form" autocomplete="off"><input type="hidden" name="recordId" value="${escapeHtml(person.id || '')}"><label>Nama pelamar<input name="name" required maxlength="120" value="${escapeHtml(person.name || '')}" placeholder="Contoh: Ayu Demo"></label><label>Kontak<input name="contact" required maxlength="180" value="${escapeHtml(person.contact || '')}" placeholder="ayu@example.test"></label><label>Kanal<input name="channel" required maxlength="80" value="${escapeHtml(person.channel || '')}" placeholder="Instagram"></label><label>Handle<input name="handle" required maxlength="120" value="${escapeHtml(person.handle || '')}" placeholder="@ayu_demo"></label><label>Status<select name="status">${statuses.map((s) => `<option ${person.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label><label>Catatan<textarea name="notes" maxlength="1000">${escapeHtml(person.notes || '')}</textarea></label><label>Unggah CV PDF (maksimal 5 MB)<input type="file" name="cv" accept="application/pdf,.pdf"><small>${person.cv ? `CV tersimpan: ${escapeHtml(person.cv.name)}. Pilih PDF baru untuk mengganti.` : 'File dienkripsi sebelum disimpan secara lokal.'}</small></label><div class="form-actions"><button class="btn primary" type="submit">Simpan pelamar</button><button class="btn" type="reset">Kosongkan formulir</button></div></form>`
  }
  function pdfExample() {
    const stream =
      'BT /F1 18 Tf 50 760 Td (CONTOH FIKTIF - BUKAN DATA NYATA) Tj 0 -32 Td /F1 12 Tf (CV pelamar Affiliate SARALIE) Tj 0 -22 Td (Nama: Ayu Demo) Tj 0 -18 Td (Kontak: ayu@example.test) Tj 0 -18 Td (Kanal: Instagram / @ayu_demo) Tj ET'
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
    ]
    let pdf = '%PDF-1.4\n',
      offsets = [0]
    objects.forEach((obj, i) => {
      offsets.push(pdf.length)
      pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`
    })
    const xref = pdf.length
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
      .slice(1)
      .map((o) => String(o).padStart(10, '0') + ' 00000 n \n')
      .join(
        ''
      )}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
    return new Blob([pdf], { type: 'application/pdf' })
  }
  async function seedExample() {
    if (people.length) return
    const blob = pdfExample()
    await validatePdf(blob)
    const person = {
      id: 'saralie-affiliate-demo',
      name: 'Ayu Demo',
      contact: 'ayu@example.test',
      channel: 'Instagram',
      handle: '@ayu_demo',
      status: 'Baru',
      notes: 'Profil dan CV fiktif untuk mencoba alur demo.',
      cv: {
        name: 'CV-Ayu-Demo.pdf',
        type: 'application/pdf',
        data: bytesToBase64(new Uint8Array(await blob.arrayBuffer()))
      },
      updatedAt: new Date().toISOString()
    }
    await writeRecord(person)
    people = [person]
    paintList()
    showMessage('Contoh fiktif tersimpan dan terenkripsi di browser ini.')
  }
  function applicantsPage() {
    if (access && !access.can('Pelamar affiliate'))
      return '<section class="page"><div class="notice" role="status">Akses modul Pelamar Affiliate belum diberikan.</div></section>'
    return `<section class="page"><div class="pagehead"><div><div class="eyebrow">SARALIE · DEMO LOKAL</div><h1>Pelamar Affiliate</h1><p class="sub">Data dan CV hanya tersimpan terenkripsi di browser ini.</p></div></div><div class="notice" style="margin-bottom:14px"><b>Privasi:</b> biodata dan isi CV dienkripsi dengan AES-GCM sebelum masuk IndexedDB; sandi tidak disimpan. Penyimpanan lokal pada profil browser/perangkat ini tidak tersinkron dan dapat diakses oleh pengguna OS atau browser yang sama. Hindari perangkat bersama.</div><form id="applicantUnlock" class="form" autocomplete="off"><label>Sandi enkripsi (minimal 12 karakter)<input type="password" name="passphrase" required minlength="12" autocomplete="new-password"></label><button class="btn primary" type="submit">Buka / buat penyimpanan</button><small>Sandi yang sama diperlukan setiap kali membuka data. Jika terlupa, data terenkripsi tidak dapat dipulihkan.</small></form><button class="btn" type="button" id="applicantLock" ${unlockPassphrase ? '' : 'hidden'}>Kunci arsip</button><div id="applicantMessage" class="notice" role="status" aria-live="polite"></div><div class="section-head"><div><h2>Daftar pelamar</h2><p id="applicantCount" class="muted">Buka penyimpanan untuk melihat data.</p></div><button type="button" id="applicantSeed" class="btn" hidden>Muat contoh</button></div><label class="search-field">Cari pelamar<input id="applicantSearch" type="search" placeholder="Nama, kanal, handle, atau status"></label><div id="applicantList" class="table-wrap"><p class="muted">Buka penyimpanan terlebih dahulu.</p></div><div class="section-head"><h2 id="applicantFormTitle">Tambah pelamar</h2></div><div id="applicantFormRoot">${formMarkup()}</div></section>`
  }
  function handleError(error) {
    if (error?.name === 'OperationError')
      return showMessage(
        'Sandi tidak sesuai atau arsip tidak dapat dibuka.',
        true
      )
    showMessage(
      error?.message ||
        'Operasi gagal. Data tersimpan sebelumnya tidak diubah.',
      true
    )
  }
  document.addEventListener(
    'submit',
    async (event) => {
      if (access && !access.can('Pelamar affiliate')) return
      if (event.target.id === 'applicantUnlock') {
        event.preventDefault()
        const input = event.target.elements.passphrase,
          pass = input.value
        try {
          db = db || (await openDb())
          await loadAll(pass)
          paintList()
          showMessage('Penyimpanan berhasil dibuka.')
          input.value = ''
          input.blur()
        } catch (error) {
          handleError(error)
        }
      } else if (event.target.id === 'applicantForm') {
        event.preventDefault()
        const form = event.target,
          values = Object.fromEntries(new FormData(form).entries())
        try {
          await saveApplicant(values, form.elements.cv.files[0], values.recordId)
          document.getElementById('applicantFormRoot').innerHTML = formMarkup()
          document.getElementById('applicantFormTitle').textContent =
            'Tambah pelamar'
          paintList()
          showMessage('Pelamar tersimpan secara lokal.')
        } catch (error) {
          handleError(error)
        }
      }
    },
    true
  )
  document.addEventListener(
    'click',
    async (event) => {
      if (access && !access.can('Pelamar affiliate')) return
      const button = event.target.closest('button')
      if (!button) return
      try {
        if (button.id === 'applicantLock') {
          unlockPassphrase = undefined
          people = []
          revisions.clear()
          filter = ''
          render()
        } else if (button.id === 'applicantSeed') await seedExample()
        else if (button.dataset.appEdit) {
          const person = people.find((p) => p.id === button.dataset.appEdit)
          if (!person) return
          document.getElementById('applicantFormRoot').innerHTML =
            formMarkup(person)
          document.getElementById('applicantFormTitle').textContent =
            `Edit ${person.name}`
          document
            .getElementById('applicantForm')
            .scrollIntoView({ block: 'center' })
        } else if (button.dataset.appDownload)
          await downloadCv(button.dataset.appDownload)
        else if (button.dataset.appRemoveCv) {
          await removeCv(button.dataset.appRemoveCv)
          paintList()
          showMessage('CV dihapus dari penyimpanan lokal.')
        }
      } catch (error) {
        handleError(error)
      }
    },
    true
  )
  document.addEventListener(
    'input',
    (event) => {
      if (access && !access.can('Pelamar affiliate')) return
      if (event.target.id === 'applicantSearch') {
        const cursor = event.target.selectionStart
        filter = event.target.value
        paintList()
        const input = document.getElementById('applicantSearch')
        input.focus()
        input.setSelectionRange(cursor, cursor)
      }
    },
    true
  )
  window.SaralieApplicants = {
    applicantsPage,
    validateApplicant,
    validatePdf,
    encryptRecord,
    decryptRecord,
    escapeHtml,
    pdfExample,
    personRow,
    get dbName() {
      return dbName
    },
    get people() {
      return structuredClone(people)
    }
  }
  window.applicantsPage = function () {
    if (unlockPassphrase) queueMicrotask(paintList)
    return applicantsPage()
  }
})()
