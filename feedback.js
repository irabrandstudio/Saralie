/* SARALIE F5/F5a demo extension. Load this classic script after index.html's original script. */
;(function (global) {
  'use strict'

  const TESTIMONIAL_CHANNELS = ['Galeri testimoni demo', 'Halaman produk demo']
  const DEMO_DATE = '2026-12-06'
  let galleryChannel = 'Semua kanal'

  function ensureState(target) {
    if (!Array.isArray(target.testimonials)) target.testimonials = []
    if (!Array.isArray(target.feedback)) target.feedback = []
    return target
  }

  function log(record, action, note) {
    record.history.push({
      action,
      note: note || '',
      at: new Date().toISOString(),
      actor: 'Tim demo'
    })
    record.updatedAt = record.history[record.history.length - 1].at
  }

  function getTestimonial(target, id) {
    return ensureState(target).testimonials.find((item) => item.id === id)
  }

  function getFeedback(target, id) {
    return ensureState(target).feedback.find((item) => item.id === id)
  }

  function consentMatches(record) {
    return Boolean(
      record &&
        record.consent &&
        record.consent.approved === true &&
        record.consent.quote === record.quote &&
        record.consent.displayName === record.displayName &&
        record.consent.channel === record.channel
    )
  }

  function createDraft(target, feedbackId, options) {
    ensureState(target)
    const feedback = getFeedback(target, feedbackId)
    if (!feedback) throw new Error('Feedback tidak ditemukan.')
    if (Number(feedback.rating) < 4)
      throw new Error(
        'Hanya feedback positif yang dapat dipilih sebagai calon testimoni.'
      )
    const existing = target.testimonials.find(
      (item) => item.feedbackId === feedbackId && item.status !== 'Dicabut'
    )
    if (existing) return existing
    const input = options || {}
    const record = {
      id:
        'TM-' +
        Date.now().toString(36).toUpperCase() +
        '-' +
        Math.random().toString(36).slice(2, 6).toUpperCase(),
      feedbackId: feedback.id,
      product: feedback.product,
      quote: String(input.quote == null ? feedback.text : input.quote).trim(),
      displayName: String(
        input.displayName == null ? 'Anonim' : input.displayName
      ).trim(),
      channel: String(
        input.channel == null ? TESTIMONIAL_CHANNELS[0] : input.channel
      ),
      status: 'Draf',
      consent: null,
      publishedAt: null,
      updatedAt: null,
      history: []
    }
    if (
      !record.quote ||
      !record.displayName ||
      !TESTIMONIAL_CHANNELS.includes(record.channel)
    ) {
      throw new Error('Kutipan, nama tampilan, dan kanal wajib valid.')
    }
    target.testimonials.unshift(record)
    log(record, 'Draf dibuat', 'Berasal dari feedback demo positif.')
    return record
  }

  function updateDraft(target, id, changes) {
    const record = getTestimonial(target, id)
    if (!record || record.status === 'Dicabut')
      throw new Error('Draf testimoni tidak tersedia.')
    const next = changes || {}
    const quote = next.quote == null ? record.quote : String(next.quote).trim()
    const displayName =
      next.displayName == null
        ? record.displayName
        : String(next.displayName).trim()
    const channel = next.channel == null ? record.channel : String(next.channel)
    if (!quote || !displayName || !TESTIMONIAL_CHANNELS.includes(channel)) {
      throw new Error('Kutipan, nama tampilan, dan kanal wajib valid.')
    }
    const changed =
      quote !== record.quote ||
      displayName !== record.displayName ||
      channel !== record.channel
    if (changed) {
      record.quote = quote
      record.displayName = displayName
      record.channel = channel
      record.consent = null
      if (record.status === 'Tayang') {
        record.status = 'Draf'
        record.publishedAt = null
      }
      log(
        record,
        'Versi draf diubah',
        'Persetujuan hanya berlaku pada kutipan, nama tampilan, dan kanal yang sama persis.'
      )
    }
    return record
  }

  function recordConsent(target, id, details) {
    const record = getTestimonial(target, id)
    if (!record || record.status === 'Dicabut')
      throw new Error('Draf testimoni tidak tersedia.')
    const input = details || {}
    if (input.approved !== true)
      throw new Error(
        'Persetujuan atas versi persis harus dicatat terlebih dahulu.'
      )
    updateDraft(target, id, input)
    record.consent = {
      quote: record.quote,
      displayName: record.displayName,
      channel: record.channel,
      approved: true,
      at: new Date().toISOString(),
      actor: 'Tim demo'
    }
    if (record.status !== 'Tayang') record.status = 'Disetujui'
    log(
      record,
      'Persetujuan versi dicatat',
      'Kutipan, nama tampilan, dan kanal disetujui secara persis (simulasi demo).'
    )
    return record
  }

  function canPublish(target, id) {
    const record = getTestimonial(target, id)
    const feedback = record && getFeedback(target, record.feedbackId)
    return Boolean(
      record &&
        record.status !== 'Dicabut' &&
        Number(feedback && feedback.rating) >= 4 &&
        consentMatches(record)
    )
  }

  function publish(target, id) {
    const record = getTestimonial(target, id)
    if (!canPublish(target, id))
      throw new Error(
        'Persetujuan untuk versi kutipan, nama tampilan, dan kanal yang persis sama diperlukan sebelum tayang.'
      )
    if (record.status === 'Tayang') return record
    record.status = 'Tayang'
    record.publishedAt = new Date().toISOString()
    log(record, 'Ditayangkan', 'Pratinjau lokal menggunakan field publik saja.')
    return record
  }

  function withdraw(target, id, reason) {
    const record = getTestimonial(target, id)
    if (!record || record.status === 'Dicabut')
      throw new Error('Testimoni aktif tidak ditemukan.')
    record.status = 'Dicabut'
    record.publishedAt = null
    log(
      record,
      'Izin dicabut',
      String(reason || 'Tayangan ditarik dari galeri demo.').trim()
    )
    return record
  }

  function publicGallery(target, channel) {
    return ensureState(target)
      .testimonials.filter(
        (record) =>
          record.status === 'Tayang' &&
          consentMatches(record) &&
          (!channel || record.channel === channel)
      )
      .map((record) => ({
        quote: record.quote,
        displayName: record.displayName,
        product: record.product
      }))
  }

  const api = {
    TESTIMONIAL_CHANNELS,
    ensureState,
    createDraft,
    updateDraft,
    recordConsent,
    canPublish,
    publish,
    withdraw,
    publicGallery,
    consentMatches
  }
  global.SARALIEFeedback = api

  if (!global.document) return

  // `state`, `save`, `render`, and the existing UI helpers are global bindings in the source classic script.
  try {
    ensureState(state)
  } catch (_) {
    return
  }

  function h(value) {
    return typeof global.esc === 'function'
      ? global.esc(value)
      : String(value == null ? '' : value).replace(
          /[&<>"']/g,
          (ch) =>
            ({
              '&': '&amp;',
              '<': '&lt;',
              '>': '&gt;',
              '"': '&quot;',
              "'": '&#39;'
            })[ch]
        )
  }
  function fmtDate(value) {
    if (typeof global.date === 'function') return global.date(value)
    return h(value || '—')
  }
  function statusBadge(label) {
    return typeof global.badge === 'function'
      ? global.badge(label)
      : '<span class="badge gray">' + h(label) + '</span>'
  }
  function persist() {
    try {
      global.save()
      return true
    } catch (error) {
      if (error.name === 'AbortError') return false
      throw error
    }
  }
  function show(title, html) {
    if (typeof global.showModal === 'function') global.showModal(title, html)
  }
  function notify(message) {
    if (typeof global.toast === 'function') global.toast(message)
  }
  function feedbackRecord(id) {
    return getFeedback(state, id)
  }
  function testimonialRecord(id) {
    return getTestimonial(state, id)
  }

  function publicCard(card) {
    return (
      '<article class="panel feedback-card saralie-public-card"><div class="rating" aria-label="Testimoni">“</div><p>“' +
      h(card.quote) +
      '”</p><div class="feedback-meta"><b>' +
      h(card.displayName) +
      '</b><small class="muted">' +
      h(card.product) +
      '</small></div></article>'
    )
  }

  function feedbackPageOverride() {
    const list = state.feedback.filter(
      (item) => feedbackFilter === 'Semua' || item.status === feedbackFilter
    )
    const cards =
      list
        .map(
          (item) =>
            '<article class="panel feedback-card"><div class="feedback-meta"><div><h3>' +
            h(item.category) +
            ' <span class="rating">' +
            '★'.repeat(Number(item.rating)) +
            '☆'.repeat(5 - Number(item.rating)) +
            '</span></h3><small class="muted">' +
            h(item.id) +
            ' · ' +
            fmtDate(item.date) +
            '</small></div>' +
            statusBadge(item.status) +
            '</div><p>“' +
            h(item.text) +
            '”</p><div class="feedback-meta"><small class="muted">' +
            h(item.product) +
            ' · ' +
            h(item.batch || 'Batch belum dicatat') +
            '</small><button class="btn small" data-feedback="' +
            h(item.id) +
            '">Tindak lanjuti</button></div>' +
            (item.note
              ? '<div class="notice" style="margin-top:12px">Catatan tindak lanjut demo: ' +
                h(item.note) +
                '</div>'
              : '') +
            '</article>'
        )
        .join('') ||
      '<div class="panel empty">Belum ada feedback pada filter ini.</div>'
    const gallery = publicGallery(
      state,
      galleryChannel === 'Semua kanal' ? undefined : galleryChannel
    )
    return (
      global.head(
        'Feedback pemakaian',
        'Masukan sintetis setelah pemakaian produk · tanpa identitas pelanggan',
        '<button class="btn primary" data-action="new-feedback">＋ Catat feedback demo</button>'
      ) +
      '<div class="filters" style="margin-bottom:15px">' +
      ['Semua', 'Baru', 'Ditinjau', 'Ditindaklanjuti']
        .map(
          (status) =>
            '<button class="btn small ' +
            (feedbackFilter === status ? 'primary' : '') +
            '" data-feedback-filter="' +
            status +
            '">' +
            status +
            '</button>'
        )
        .join('') +
      '<span class="muted" style="font-size:12px">' +
      list.length +
      ' masukan</span></div>' +
      '<div class="grid lower">' +
      cards +
      '</div><div class="notice" style="margin-top:15px">Gunakan hanya data fiktif pada demo. Rating tinggi tidak otomatis membuat testimoni tayang; izin untuk versi persis tetap wajib.</div>' +
      '<section class="panel pad" style="margin-top:17px"><div class="section-title"><div><h2>Pratinjau galeri publik · lokal</h2><small class="muted">Hanya kutipan, nama tampilan, dan produk yang sudah diizinkan serta aktif.</small></div><div class="toolbar"><select class="select" id="testimonialGalleryFilter" aria-label="Filter kanal galeri"><option ' +
      (galleryChannel === 'Semua kanal' ? 'selected' : '') +
      '>Semua kanal</option>' +
      TESTIMONIAL_CHANNELS.map(
        (channel) =>
          '<option ' +
          (galleryChannel === channel ? 'selected' : '') +
          '>' +
          h(channel) +
          '</option>'
      ).join('') +
      '</select><span class="badge gray">' +
      gallery.length +
      ' tayang</span></div></div><div class="grid lower">' +
      (gallery.map(publicCard).join('') ||
        '<div class="empty">Belum ada testimoni demo yang disetujui untuk tayang.</div>') +
      '</div></section>'
    )
  }

  function newFeedbackOverride() {
    const products = Array.from(
      new Set(state.feedback.map((item) => item.product).filter(Boolean))
    )
    if (!products.length) products.push('Sabun SARALIE 100 g')
    const categories = ['Aroma', 'Kemasan', 'Tekstur', 'Pemakaian', 'Bentuk']
    show(
      'Catat feedback setelah pemakaian',
      '<div class="notice" style="margin-bottom:14px">Form ini untuk masukan fiktif demo. Jangan masukkan nama, kontak, atau kutipan pelanggan nyata.</div><form class="form" id="feedbackIntakeForm"><label>Produk<select name="product" required>' +
        products
          .map((product) => '<option>' + h(product) + '</option>')
          .join('') +
        '</select></label><label>Tanggal feedback<input name="date" type="date" value="' +
        DEMO_DATE +
        '" required></label><label>Kategori<select name="category" required>' +
        categories
          .map((category) => '<option>' + category + '</option>')
          .join('') +
        '</select></label><label>Rating 1–5<select name="rating" required>' +
        [5, 4, 3, 2, 1]
          .map((rating) => '<option>' + rating + '</option>')
          .join('') +
        '</select></label><label>Batch demo (opsional)<input name="batch" placeholder="BATCH-DEMO-07"></label><label>Pengalaman pemakaian<textarea name="text" required maxlength="600" placeholder="Masukan fiktif setelah memakai produk"></textarea></label><div class="form-actions"><button class="btn" type="button" data-close>Batal</button><button class="btn primary" type="submit">Simpan feedback demo</button></div></form>'
    )
  }

  function testimonialStatus(record) {
    if (!record.consent)
      return '<div class="notice">Belum ada persetujuan versi persis. Testimoni tetap internal.</div>'
    if (!consentMatches(record))
      return '<div class="notice" style="border-color:#f2cfcb;background:#fff6f5;color:#a9443a">Isi kutipan, nama, atau kanal berubah. Minta persetujuan ulang sebelum tayang.</div>'
    return '<div class="notice">Persetujuan versi persis tercatat (simulasi demo).</div>'
  }

  function openTestimonial(id) {
    const record = testimonialRecord(id)
    if (!record) return
    const feedback = feedbackRecord(record.feedbackId)
    const canShow = canPublish(state, id)
    const galleryCard = {
      quote: record.quote,
      displayName: record.displayName,
      product: record.product
    }
    const history = record.history
      .slice()
      .reverse()
      .map(
        (entry) =>
          '<div class="mini-row"><div><b>' +
          h(entry.action) +
          '</b><small>' +
          h(entry.note || 'Riwayat demo') +
          '</small></div><small>' +
          h(new Date(entry.at).toLocaleString('id-ID')) +
          '</small></div>'
      )
      .join('')
    const fields =
      record.status === 'Dicabut'
        ? '<div class="detail-grid"><div class="detail-cell"><small>Kutipan terakhir</small><b>' +
          h(record.quote) +
          '</b></div><div class="detail-cell"><small>Nama tampilan</small><b>' +
          h(record.displayName) +
          '</b></div><div class="detail-cell"><small>Kanal terakhir</small><b>' +
          h(record.channel) +
          '</b></div></div>'
        : '<form class="form" id="testimonialDraftForm" data-testimonial-id="' +
          h(id) +
          '"><label>Kutipan final<textarea name="quote" maxlength="600" required>' +
          h(record.quote) +
          '</textarea></label><label>Nama tampilan<select name="displayName"><option ' +
          (record.displayName === 'Anonim' ? 'selected' : '') +
          '>Anonim</option><option ' +
          (record.displayName === 'Inisial demo' ? 'selected' : '') +
          '>Inisial demo</option><option ' +
          (record.displayName === 'Tanpa nama' ? 'selected' : '') +
          '>Tanpa nama</option></select></label><label>Kanal yang disetujui<select name="channel">' +
          TESTIMONIAL_CHANNELS.map(
            (channel) =>
              '<option ' +
              (record.channel === channel ? 'selected' : '') +
              '>' +
              h(channel) +
              '</option>'
          ).join('') +
          '</select></label><div class="section-title" style="margin:0"><b>Pratinjau yang akan terlihat</b><span class="badge gray">' +
          h(record.channel) +
          '</span></div><div data-public-preview>' +
          publicCard(galleryCard) +
          '</div><button class="btn" type="submit">Simpan versi draf</button></form>'
    const approval =
      record.status === 'Dicabut'
        ? ''
        : '<form class="form" id="testimonialConsentForm" data-testimonial-id="' +
          h(id) +
          '"><label style="display:flex;grid-template-columns:auto 1fr;align-items:start"><input type="checkbox" name="approved" value="yes" required style="margin-top:2px"><span>Persetujuan telah diterima untuk kutipan, nama tampilan, dan kanal persis seperti pratinjau di atas.</span></label><button class="btn" type="submit">Catat persetujuan versi ini</button></form>'
    const publishButton =
      '<button class="btn primary" data-testimonial-action="publish" data-id="' +
      h(id) +
      '" ' +
      (canShow
        ? ''
        : 'disabled title="Persetujuan versi persis wajib tercatat"') +
      '>Tampilkan di galeri demo</button>'
    const revokeButton =
      record.status !== 'Dicabut'
        ? '<button class="btn danger" data-testimonial-action="withdraw" data-id="' +
          h(id) +
          '">Tarik tayangan / cabut izin</button>'
        : ''
    show(
      'Testimoni demo · ' + h(id),
      '<div class="detail-grid"><div class="detail-cell"><small>Status tayangan</small><b>' +
        h(record.status) +
        '</b></div><div class="detail-cell"><small>Produk sumber</small><b>' +
        h(record.product) +
        '</b></div></div><div style="margin:13px 0">' +
        testimonialStatus(record) +
        '</div>' +
        fields +
        (record.status === 'Dicabut' ? '' : approval) +
        '<div class="toolbar" style="justify-content:flex-end;margin-top:12px">' +
        publishButton +
        revokeButton +
        '</div><section style="margin-top:17px"><div class="section-title"><h2>Riwayat keputusan</h2></div><div class="mini-list">' +
        (history || '<div class="empty">Belum ada riwayat.</div>') +
        '</div></section><p class="muted" style="font-size:11px">Demo lokal tanpa login. Tindakan ini tidak menerbitkan konten ke kanal sungguhan.</p>'
    )
  }

  function feedbackDetailOverride(id) {
    const item = feedbackRecord(id)
    if (!item) return
    const existing = state.testimonials.find(
      (record) => record.feedbackId === id && record.status !== 'Dicabut'
    )
    const revoked = state.testimonials.find(
      (record) => record.feedbackId === id && record.status === 'Dicabut'
    )
    const canCreate = Number(item.rating) >= 4
    const selection =
      (existing
        ? '<button class="btn" data-testimonial-action="open" data-id="' +
          h(existing.id) +
          '">Kelola draf testimoni · ' +
          h(existing.status) +
          '</button>'
        : canCreate
          ? '<button class="btn" data-testimonial-action="create" data-feedback-id="' +
            h(id) +
            '">Siapkan calon testimoni</button>'
          : '<span class="muted" style="font-size:12px">Masukan ini belum ditandai positif untuk kurasi testimoni.</span>') +
      (revoked
        ? '<button class="btn small" data-testimonial-action="open" data-id="' +
          h(revoked.id) +
          '">Buka riwayat izin dicabut</button>'
        : '')
    const notes =
      '<div class="detail-grid"><div class="detail-cell"><small>Produk</small><b>' +
      h(item.product) +
      '</b></div><div class="detail-cell"><small>Kategori / rating</small><b>' +
      h(item.category) +
      ' · ' +
      h(item.rating) +
      '/5</b></div><div class="detail-cell"><small>Tanggal / batch</small><b>' +
      fmtDate(item.date) +
      ' · ' +
      h(item.batch || '—') +
      '</b></div><div class="detail-cell"><small>Status tindak lanjut</small>' +
      statusBadge(item.status) +
      '</div></div><p>' +
      h(item.text) +
      '</p>'
    show(
      'Feedback ' + h(id),
      '<div class="notice" style="margin-bottom:14px">Feedback demo fiktif, tanpa identitas pelanggan.</div>' +
        notes +
        '<form class="form" id="feedbackNoteForm" data-feedback-id="' +
        h(id) +
        '"><label>Catatan tindak lanjut internal<textarea name="note" placeholder="Wajib diisi untuk status Ditindaklanjuti">' +
        h(item.note || '') +
        '</textarea></label><label>Perbarui status<select name="status">' +
        ['Baru', 'Ditinjau', 'Ditindaklanjuti']
          .map(
            (status) =>
              '<option ' +
              (item.status === status ? 'selected' : '') +
              '>' +
              status +
              '</option>'
          )
          .join('') +
        '</select></label><div class="form-actions"><button class="btn" type="button" data-close>Tutup</button><button class="btn primary" type="submit">Simpan tindak lanjut</button></div></form><div class="toolbar" style="justify-content:flex-end;margin-top:14px">' +
        selection +
        '</div>'
    )
  }

  global.feedbackPage = feedbackPageOverride
  global.feedbackDetail = feedbackDetailOverride
  global.newFeedback = newFeedbackOverride

  function currentFormValues(form) {
    const data = new FormData(form)
    return {
      quote: data.get('quote'),
      displayName: data.get('displayName'),
      channel: data.get('channel')
    }
  }

  document.addEventListener('click', function (event) {
    const button = event.target.closest('[data-testimonial-action]')
    if (!button) return
    const action = button.dataset.testimonialAction
    const id = button.dataset.id
    try {
      if (action === 'create') {
        const record = createDraft(state, button.dataset.feedbackId)
        if (!persist()) return
        openTestimonial(record.id)
      } else if (action === 'open') {
        openTestimonial(id)
      } else if (action === 'publish') {
        const form = document.getElementById('testimonialDraftForm')
        if (form) updateDraft(state, id, currentFormValues(form))
        publish(state, id)
        if (!persist()) return
        if (typeof global.closeModal === 'function') global.closeModal()
        if (typeof global.render === 'function') global.render()
        notify('Testimoni demo tayang di pratinjau lokal.')
      } else if (action === 'withdraw') {
        withdraw(state, id, 'Izin ditarik dalam simulasi demo.')
        if (!persist()) return
        if (typeof global.closeModal === 'function') global.closeModal()
        if (typeof global.render === 'function') global.render()
        notify('Tayangan demo ditarik; riwayat izin tetap tersimpan.')
      }
    } catch (error) {
      if (action === 'publish' && !canPublish(state, id)) {
        if (!persist()) return
        openTestimonial(id)
      }
      notify(error.message)
    }
  })

  document.addEventListener('input', function (event) {
    const form = event.target.closest('#testimonialDraftForm')
    if (!form) return
    const preview = document.querySelector('[data-public-preview]')
    if (!preview) return
    const values = currentFormValues(form)
    const record = testimonialRecord(form.dataset.testimonialId)
    preview.innerHTML = publicCard({
      quote: values.quote,
      displayName: values.displayName,
      product: record.product
    })
    const channelBadge = form.querySelector('.section-title .badge')
    if (channelBadge) channelBadge.textContent = values.channel
  })

  document.addEventListener('change', function (event) {
    if (event.target && event.target.id === 'testimonialGalleryFilter') {
      galleryChannel = event.target.value
      if (typeof global.render === 'function') global.render()
      return
    }
    const form = event.target && event.target.closest('#testimonialDraftForm')
    if (!form) return
    const preview = document.querySelector('[data-public-preview]')
    const record = testimonialRecord(form.dataset.testimonialId)
    if (!preview || !record) return
    const values = currentFormValues(form)
    preview.innerHTML = publicCard({
      quote: values.quote,
      displayName: values.displayName,
      product: record.product
    })
    const channelBadge = form.querySelector('.section-title .badge')
    if (channelBadge) channelBadge.textContent = values.channel
  })

  // Capture before the original submit listener so an invalid follow-up is never saved.
  document.addEventListener(
    'submit',
    function (event) {
      const form = event.target
      if (!form || form.id !== 'feedbackNoteForm') return
      const data = new FormData(form)
      const note = String(data.get('note') || '').trim()
      const status = data.get('status')
      if (status === 'Ditindaklanjuti' && !note) {
        event.preventDefault()
        event.stopImmediatePropagation()
        notify(
          'Catatan tindak lanjut wajib diisi untuk status Ditindaklanjuti.'
        )
        return
      }
      event.preventDefault()
      event.stopImmediatePropagation()
      const item = feedbackRecord(form.dataset.feedbackId)
      if (!item) {
        notify('Feedback tidak ditemukan.')
        return
      }
      item.note = note
      item.status = status
      if (!persist()) return
      if (typeof global.closeModal === 'function') global.closeModal()
      if (typeof global.render === 'function') global.render()
      notify('Tindak lanjut feedback tersimpan.')
    },
    true
  )

  document.addEventListener('submit', function (event) {
    const form = event.target
    if (form.id === 'feedbackIntakeForm') {
      event.preventDefault()
      const data = new FormData(form)
      const text = String(data.get('text') || '').trim()
      const rating = Number(data.get('rating'))
      if (!text || !Number.isInteger(rating) || rating < 1 || rating > 5) {
        notify('Isi masukan dan rating 1–5 wajib valid.')
        return
      }
      state.feedback.unshift({
        id: 'F-' + Date.now().toString(36).toUpperCase(),
        product: data.get('product'),
        date: data.get('date') || DEMO_DATE,
        category: data.get('category'),
        rating,
        status: 'Baru',
        batch: String(data.get('batch') || '').trim(),
        text,
        note: ''
      })
      if (!persist()) return
      if (typeof global.closeModal === 'function') global.closeModal()
      if (typeof global.render === 'function') global.render()
      notify('Feedback demo tersimpan untuk ditinjau.')
      return
    }
    if (form.id === 'testimonialDraftForm') {
      event.preventDefault()
      try {
        updateDraft(state, form.dataset.testimonialId, currentFormValues(form))
        if (!persist()) return
        openTestimonial(form.dataset.testimonialId)
        notify('Versi draf tersimpan; persetujuan ulang mungkin diperlukan.')
      } catch (error) {
        notify(error.message)
      }
      return
    }
    if (form.id === 'testimonialConsentForm') {
      event.preventDefault()
      try {
        const draft = document.getElementById('testimonialDraftForm')
        if (!draft)
          throw new Error('Pratinjau versi testimoni tidak ditemukan.')
        const values = currentFormValues(draft)
        const approved = new FormData(form).get('approved') === 'yes'
        recordConsent(state, form.dataset.testimonialId, {
          ...values,
          approved
        })
        if (!persist()) return
        openTestimonial(form.dataset.testimonialId)
        notify('Persetujuan versi demo tercatat.')
      } catch (error) {
        notify(error.message)
      }
    }
  })

  // The original script renders before this file loads; refresh only when the feedback view is already open.
  try {
    if (page === 'Feedback' && typeof global.render === 'function')
      global.render()
  } catch (_) {
    /* Page will use the override on next render. */
  }
})(globalThis)
