;(function (global) {
  'use strict'

  const PARTNER_TYPES = ['Distributor', 'Affiliate']
  const MAX_TEXT = 12000

  function modelState(model) {
    let liveState
    if (model) liveState = model
    else if (typeof state !== 'undefined') liveState = state
    else liveState = global.state
    const target = liveState
    if (!target || typeof target !== 'object') throw new Error('State demo tidak tersedia.')
    if (!Array.isArray(target.partnerships)) target.partnerships = []
    return target
  }

  function safeText(value, label, max = MAX_TEXT, required = false) {
    const text = String(value ?? '').trim()
    if (required && !text) throw new Error(label + ' wajib diisi.')
    if (text.length > max) throw new Error(label + ' terlalu panjang.')
    return text
  }

  function validEmail(value) {
    const email = String(value ?? '').trim()
    // Exactly one address. Refuse header injection and recipient lists before parsing.
    if (/[,;\s\r\n]/.test(email)) throw new Error('Email harus berisi satu alamat saja, tanpa baris baru.')
    if (email.length > 254 || !/^[^<>()[\]\\,:;\s@"]+@[^<>()[\]\\,:;\s@"]+(?:\.[^<>()[\]\\,:;\s@"]+)*$/.test(email))
      throw new Error('Alamat email tidak valid.')
    const [local, domain] = email.split('@')
    if (local.length > 64 || domain.length > 253 || domain.split('.').some((part) => !part || part.length > 63 || part.startsWith('-') || part.endsWith('-')))
      throw new Error('Alamat email tidak valid.')
    return email
  }

  function partnerFields(fields) {
    const type = safeText(fields.type, 'Jenis mitra', 24, true)
    if (!PARTNER_TYPES.includes(type)) throw new Error('Jenis mitra harus Distributor atau Affiliate.')
    return {
      type,
      name: safeText(fields.name, 'Nama mitra', 100, true),
      contactName: safeText(fields.contactName, 'Nama kontak', 100, true),
      email: validEmail(fields.email),
      phone: safeText(fields.phone, 'Telepon', 40),
      notes: safeText(fields.notes, 'Catatan', 1000)
    }
  }

  function uniqueEmail(model, email, exceptId) {
    if (model.partnerships.some((row) => row.id !== exceptId && String(row.email).toLowerCase() === email.toLowerCase()))
      throw new Error('Email sudah digunakan mitra lain.')
  }

  function nextId(model) {
    const highest = model.partnerships.reduce((max, row) => {
      const n = Number(String(row.id || '').match(/^MIT-(\d+)$/)?.[1] || 0)
      return Math.max(max, n)
    }, 0)
    return 'MIT-' + String(highest + 1).padStart(3, '0')
  }

  function findPartner(model, id) {
    const partner = model.partnerships.find((row) => row.id === id)
    if (!partner) throw new Error('Mitra tidak ditemukan.')
    return partner
  }

  function createPartner(model, fields) {
    const target = modelState(model)
    const clean = partnerFields(fields || {})
    uniqueEmail(target, clean.email)
    const partner = { id: nextId(target), ...clean, createdAt: new Date().toISOString(), draft: null }
    target.partnerships.push(partner)
    return partner
  }

  function updatePartner(model, id, fields) {
    const target = modelState(model)
    const partner = findPartner(target, id)
    const clean = partnerFields(fields || {})
    uniqueEmail(target, clean.email, id)
    Object.assign(partner, clean)
    return partner
  }

  function proposalText(partner) {
    if (partner.type === 'Distributor') return [
      'USULAN DEMO — BELUM DISEPAKATI',
      'Produk: Sabun SARALIE 100 g',
      'Harga indikatif: Rp25.000 per unit (usulan; perlu persetujuan tertulis).',
      'Diskon mitra: 20% dari harga indikatif (usulan; bukan komitmen).',
      'Minimum order: 100 unit (usulan).',
      'Pembayaran: jatuh tempo 14 hari sejak invoice diterima (usulan).',
      'Pengiriman, pajak, wilayah, masa berlaku, dan retur: dibahas sebelum persetujuan.',
      'Dokumen ini adalah contoh untuk ditinjau, bukan penawaran mengikat.'
    ].join('\n')
    return [
      'USULAN DEMO — BELUM DISEPAKATI',
      'Produk: Sabun SARALIE 100 g',
      'Komisi: 10% dari transaksi yang selesai dan dibayar (usulan; perlu persetujuan tertulis).',
      'Rekonsiliasi: bulanan setelah transaksi dan retur diverifikasi (usulan).',
      'Kode/link atribusi, masa atribusi, pembatalan, pajak, dan pembayaran: dibahas sebelum persetujuan.',
      'Dokumen ini adalah contoh untuk ditinjau, bukan penawaran mengikat.'
    ].join('\n')
  }

  function defaultDraft(partner, at) {
    const terms = proposalText(partner)
    return {
      status: 'Draf',
      subject: 'Usulan kemitraan SARALIE · ' + partner.name,
      body: 'Halo ' + partner.contactName + ',\n\nKami ingin mengajak ' + partner.name + ' meninjau usulan kemitraan untuk sabun SARALIE 100 g. Syarat pada lampiran masih berupa usulan demo dan belum disepakati. Silakan tinjau dan beri masukan sebelum ada persetujuan atau tanda tangan.\n\nSalam,\nTim SARALIE',
      offerLetter: 'SURAT PENAWARAN · DEMO\nUntuk: ' + partner.name + '\nU.p.: ' + partner.contactName + '\n\n' + terms + '\n\nMohon tinjau dan konfirmasi tertulis atas seluruh syarat sebelum transaksi.\n',
      agreementDraft: 'Draf Perjanjian Kerja Sama\n\nPIHAK MITRA: ' + partner.name + '\nKONTAK: ' + partner.contactName + '\n\n' + terms + '\n\nRuang lingkup, masa berlaku, hak dan kewajiban, kerahasiaan, penghentian, penyelesaian sengketa, serta data para pihak perlu ditinjau dan disepakati sebelum penandatanganan. Draf ini bukan nasihat hukum dan belum mengikat.\n\nTanda tangan hanya setelah peninjauan dan persetujuan kedua pihak.\n',
      createdAt: at,
      updatedAt: at,
      handoffAt: null
    }
  }

  function createDraft(model, id, at = new Date().toISOString()) {
    const partner = findPartner(modelState(model), id)
    if (!partner.draft) partner.draft = defaultDraft(partner, at)
    return partner.draft
  }

  function updateDraft(model, id, fields, at = new Date().toISOString()) {
    const partner = findPartner(modelState(model), id)
    const draft = createDraft(model, id, at)
    const subject = safeText(fields.subject ?? draft.subject, 'Subjek', 200, true)
    if (/[\r\n]/.test(subject)) throw new Error('Subjek harus satu baris.')
    const body = safeText(fields.body ?? draft.body, 'Isi email', MAX_TEXT, true)
    const offerLetter = safeText(fields.offerLetter ?? draft.offerLetter, 'Surat Penawaran', MAX_TEXT, true)
    const agreementDraft = safeText(fields.agreementDraft ?? draft.agreementDraft, 'Draf Perjanjian Kerja Sama', MAX_TEXT, true)
    Object.assign(draft, { subject, body, offerLetter, agreementDraft, status: 'Draf', updatedAt: at, handoffAt: null })
    return draft
  }

  function markHandoff(model, id, at = new Date().toISOString()) {
    const draft = createDraft(model, id, at)
    draft.status = 'Handoff'
    draft.handoffAt = at
    draft.updatedAt = at
    return draft
  }

  function getAttachments(partner, draft) {
    return [
      { filename: 'Surat-Penawaran-SARALIE.txt', mime: 'text/plain; charset=UTF-8', content: draft.offerLetter },
      { filename: 'Draf-Perjanjian-Kerja-Sama-SARALIE.txt', mime: 'text/plain; charset=UTF-8', content: draft.agreementDraft }
    ]
  }

  function buildMailto(partner, draft) {
    return 'mailto:' + encodeURIComponent(validEmail(partner.email)).replace('%40','@') + '?subject=' + encodeURIComponent(draft.subject) + '&body=' + encodeURIComponent(draft.body + '\n\nLampiran manual: Surat-Penawaran-SARALIE.txt dan Draf-Perjanjian-Kerja-Sama-SARALIE.txt.')
  }

  function utf8Base64(value) {
    const bytes = new TextEncoder().encode(String(value))
    let binary = ''
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return global.btoa(binary)
  }

  function foldBase64(value) { return value.match(/.{1,76}/g)?.join('\r\n') || '' }
  function encodedHeader(value) { return '=?UTF-8?B?' + utf8Base64(value) + '?=' }

  function buildEml(partner, draft, boundary = 'saralie-demo-' + Date.now().toString(36)) {
    if (!/^[A-Za-z0-9._-]+$/.test(boundary)) throw new Error('Boundary MIME tidak valid.')
    const attachments = getAttachments(partner, draft)
    const safeSubject = String(draft.subject).replace(/[\r\n]/g, ' ')
    const chunks = [
      'To: ' + validEmail(partner.email),
      'Subject: ' + encodedHeader(safeSubject),
      'X-Unsent: 1',
      'MIME-Version: 1.0',
      'Content-Type: multipart/mixed; boundary="' + boundary + '"',
      '',
      '--' + boundary,
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      foldBase64(utf8Base64(draft.body)), ''
    ]
    for (const attachment of attachments) chunks.push(
      '--' + boundary,
      'Content-Type: ' + attachment.mime,
      'Content-Disposition: attachment; filename="' + attachment.filename + '"',
      'Content-Transfer-Encoding: base64',
      '',
      foldBase64(utf8Base64(attachment.content)), ''
    )
    chunks.push('--' + boundary + '--', '')
    return chunks.join('\r\n')
  }

  function h(value) { return typeof global.esc === 'function' ? global.esc(value) : String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])) }
  function fmtTime(value) { return value ? new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '—' }

  function partnershipsPage() {
    const target = modelState()
    const addAction = '<button class="btn primary" data-partnership-add>Tambah distributor atau affiliate</button>'
    const cards = target.partnerships.map((partner) => {
      const draft = partner.draft
      return '<article class="panel pad partnership-card"><div class="partnership-card-head"><div><span class="eyebrow">' + h(partner.type) + ' · ' + h(partner.id) + '</span><h2>' + h(partner.name) + '</h2></div><span class="badge">' + (draft ? h(draft.status === 'Handoff' ? 'Handoff · Belum dikirim' : 'Draf · Belum dikirim') : 'Belum ada draf') + '</span></div>' +
        '<p><b>' + h(partner.contactName) + '</b> · <a href="mailto:' + h(encodeURIComponent(partner.email).replace('%40','@')) + '">' + h(partner.email) + '</a>' + (partner.phone ? ' · ' + h(partner.phone) : '') + '</p>' +
        (partner.notes ? '<p class="muted">' + h(partner.notes) + '</p>' : '') +
        '<div class="toolbar"><button class="btn" data-partnership-edit="' + h(partner.id) + '">Edit mitra</button><button class="btn primary" data-partnership-draft="' + h(partner.id) + '">Buka draf penawaran</button></div>' +
        (draft ? '<small class="muted">Diperbarui ' + h(fmtTime(draft.updatedAt)) + '</small>' : '') + '</article>'
    }).join('') || '<div class="panel pad empty">Belum ada mitra. Tambahkan distributor atau affiliate demo untuk membuat draf.</div>'
    return (typeof global.head === 'function' ? global.head('Kemitraan', 'Kelola kontak mitra dan siapkan draf penawaran secara lokal.', addAction) : '<header><h1>Kemitraan</h1>' + addAction + '</header>') +
      '<div class="notice partnership-notice">Demo lokal. Email hanya membuka compose/handoff; tidak ada pengiriman otomatis. Gunakan alamat kontak mitra. Syarat komersial adalah usulan, belum disepakati.</div>' +
      '<section class="partnership-list" aria-label="Daftar mitra">' + cards + '</section>'
  }

  function formField(label, name, value, required, type = 'text') {
    return '<label>' + label + (required ? ' <span aria-hidden="true">*</span>' : '') + '<input class="input" name="' + name + '" type="' + type + '"' + (required ? ' required' : '') + ' maxlength="' + (name === 'notes' ? 1000 : 254) + '" value="' + h(value || '') + '"></label>'
  }

  function editPartner(id) {
    const partner = id ? modelState().partnerships.find((row) => row.id === id) : null
    const current = partner || { type: 'Distributor', name: '', contactName: '', email: '', phone: '', notes: '' }
    const body = '<form class="form" id="partnershipPartnerForm" data-id="' + h(id || '') + '">' +
      '<label>Jenis mitra <select class="select" name="type"><option' + (current.type === 'Distributor' ? ' selected' : '') + '>Distributor</option><option' + (current.type === 'Affiliate' ? ' selected' : '') + '>Affiliate</option></select></label>' +
      formField('Nama mitra', 'name', current.name, true) + formField('Nama kontak', 'contactName', current.contactName, true) +
      formField('Email kontak (satu alamat)', 'email', current.email, true, 'email') + formField('Telepon', 'phone', current.phone, false, 'tel') +
      '<label>Catatan<textarea class="textarea" name="notes" maxlength="1000">' + h(current.notes) + '</textarea></label>' +
      '<p class="muted">Draf ini tersimpan di browser lokal. Tidak ada email yang dikirim.</p><div class="form-actions"><button class="btn" type="button" data-close>Batal</button><button class="btn primary" type="submit">Simpan mitra</button></div></form>'
    global.showModal(id ? 'Edit mitra' : 'Tambah mitra', body)
  }

  function editDraft(id) {
    const model = modelState()
    const partner = findPartner(model, id)
    const draft = createDraft(model, id)
    const body = '<form class="form partnership-draft-form" id="partnershipDraftForm" data-id="' + h(id) + '">' +
      '<p class="notice">Untuk ' + h(partner.contactName) + ' · ' + h(partner.email) + '. Handoff hanya membuka aplikasi email/menyediakan berkas; status tidak akan menjadi terkirim.</p>' +
      formField('Subjek', 'subject', draft.subject, true) +
      '<label>Isi email<textarea class="textarea" name="body" required maxlength="' + MAX_TEXT + '">' + h(draft.body) + '</textarea></label>' +
      '<label>Surat Penawaran<textarea class="textarea" name="offerLetter" required maxlength="' + MAX_TEXT + '">' + h(draft.offerLetter) + '</textarea></label>' +
      '<label>Draf Perjanjian Kerja Sama<textarea class="textarea" name="agreementDraft" required maxlength="' + MAX_TEXT + '">' + h(draft.agreementDraft) + '</textarea></label>' +
      '<p class="muted">Syarat komersial adalah usulan demo dan belum disepakati. Tinjau dengan pihak terkait sebelum digunakan.</p>' +
      '<div class="form-actions partnership-actions"><button class="btn" type="button" data-close>Tutup</button><button class="btn" type="submit">Simpan draf</button><button class="btn" type="button" data-partnership-download-doc="offer">Unduh Surat Penawaran</button><button class="btn" type="button" data-partnership-download-doc="agreement">Unduh Draf Perjanjian Kerja Sama</button><button class="btn" type="button" data-partnership-mailto>Buka compose email</button><button class="btn" type="button" data-partnership-eml>Unduh EML draf</button><button class="btn primary" type="button" data-partnership-handoff>Catat handoff · belum dikirim</button></div></form>'
    global.showModal('Draf penawaran · ' + partner.name, body)
  }

  function modalValues(form) {
    const values = Object.fromEntries(new FormData(form).entries())
    return values
  }

  function saveState(message) {
    if (typeof global.saveDemoState === 'function') global.saveDemoState(message)
    else if (typeof global.save === 'function') global.save(message)
  }

  function notify(message) { if (typeof global.toast === 'function') global.toast(message) }
  function currentDraftForm() { return global.document?.getElementById('partnershipDraftForm') }
  function draftFromForm() {
    const form = currentDraftForm()
    if (!form) return null
    const id = form.dataset.id
    const partner = findPartner(modelState(), id)
    const draft = updateDraft(modelState(), id, modalValues(form))
    return { partner, draft, id }
  }

  function download(filename, content, mime) {
    const blob = new Blob([content], { type: mime })
    const url = URL.createObjectURL(blob)
    const anchor = global.document.createElement('a')
    anchor.href = url
    anchor.download = filename
    anchor.hidden = true
    global.document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function saveBeforeHandoff() {
    const value = draftFromForm()
    if (!value) return null
    saveState('Draf kemitraan diperbarui untuk ' + value.partner.name)
    return value
  }

  if (global.document?.addEventListener && !global.__saraliePartnershipsBound) {
    global.__saraliePartnershipsBound = true
    global.document.addEventListener('click', (event) => {
      const button = event.target.closest?.('[data-partnership-add],[data-partnership-edit],[data-partnership-draft],[data-partnership-mailto],[data-partnership-eml],[data-partnership-download-doc],[data-partnership-handoff]')
      if (!button) return
      try {
        if (button.hasAttribute('data-partnership-add')) editPartner()
        else if (button.hasAttribute('data-partnership-edit')) editPartner(button.dataset.partnershipEdit)
        else if (button.hasAttribute('data-partnership-draft')) editDraft(button.dataset.partnershipDraft)
        else if (button.hasAttribute('data-partnership-mailto')) {
          const value = saveBeforeHandoff()
          if (!value) return
          global.location.href = buildMailto(value.partner, value.draft)
          notify('Compose email dibuka; belum dikirim.')
        } else if (button.hasAttribute('data-partnership-eml')) {
          const value = saveBeforeHandoff()
          if (!value) return
          download('Draf-Penawaran-SARALIE-' + value.partner.id + '.eml', buildEml(value.partner, value.draft), 'message/rfc822;charset=utf-8')
          notify('EML draf diunduh; belum dikirim.')
        } else if (button.hasAttribute('data-partnership-download-doc')) {
          const value = saveBeforeHandoff()
          if (!value) return
          const doc = button.dataset.partnershipDownloadDoc === 'offer' ? getAttachments(value.partner, value.draft)[0] : getAttachments(value.partner, value.draft)[1]
          download(doc.filename, doc.content, doc.mime)
          notify(doc.filename + ' diunduh.')
        } else if (button.hasAttribute('data-partnership-handoff')) {
          const value = saveBeforeHandoff()
          if (!value) return
          markHandoff(modelState(), value.id)
          saveState('Handoff draf kemitraan untuk ' + value.partner.name + ' · belum dikirim')
          if (typeof global.closeModal === 'function') global.closeModal()
          global.render?.()
          notify('Status handoff dicatat; email belum dikirim.')
        }
      } catch (error) { notify(error.message || 'Perubahan tidak dapat disimpan.') }
    })
    global.document.addEventListener('submit', (event) => {
      const form = event.target
      if (!['partnershipPartnerForm', 'partnershipDraftForm'].includes(form.id)) return
      event.preventDefault()
      try {
        const model = modelState()
        const values = modalValues(form)
        if (form.id === 'partnershipPartnerForm') {
          const id = form.dataset.id
          const partner = id ? updatePartner(model, id, values) : createPartner(model, values)
          saveState('Mitra demo disimpan: ' + partner.name)
          if (typeof global.closeModal === 'function') global.closeModal()
          global.render?.()
          notify('Mitra berhasil disimpan.')
        } else {
          const id = form.dataset.id
          const partner = findPartner(model, id)
          updateDraft(model, id, values)
          saveState('Draf kemitraan diperbarui untuk ' + partner.name)
          notify('Draf tersimpan di browser lokal.')
        }
      } catch (error) { notify(error.message || 'Perubahan tidak dapat disimpan.') }
    })
  }

  global.partnershipsPage = partnershipsPage
  global.SARALIEPartnerships = { createPartner, updatePartner, createDraft, updateDraft, markHandoff, getAttachments, buildMailto, buildEml, validEmail }
})(typeof window !== 'undefined' ? window : globalThis)
