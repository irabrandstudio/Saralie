const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const sourcePath = path.join(__dirname, 'feedback.js')
const context = {
  console,
  Date,
  Math,
  JSON,
  Array,
  Object,
  String,
  Number,
  Error,
  RegExp
}
context.globalThis = context
vm.runInNewContext(
  fs.existsSync(sourcePath) ? fs.readFileSync(sourcePath, 'utf8') : '',
  context,
  { filename: sourcePath }
)
const api = context.SARALIEFeedback || {}
const freshState = () => ({
  feedback: [
    {
      id: 'F-POS',
      product: 'Sabun demo',
      rating: 5,
      text: 'Aromanya ringan dan nyaman.',
      status: 'Baru'
    },
    {
      id: 'F-LOW',
      product: 'Sabun demo',
      rating: 3,
      text: 'Masukan biasa.',
      status: 'Baru'
    }
  ],
  testimonials: []
})

test('only positive feedback can become a testimonial draft', () => {
  assert.equal(
    typeof api.createDraft,
    'function',
    'feedback.js must expose the testimonial workflow'
  )
  const state = freshState()
  assert.throws(() => api.createDraft(state, 'F-LOW'), /positif/i)
  const draft = api.createDraft(state, 'F-POS')
  assert.equal(draft.feedbackId, 'F-POS')
  assert.equal(draft.consent, null)
  assert.equal(draft.status, 'Draf')
})

test('publishing requires consent matching the exact quote, display name, and channel', () => {
  assert.equal(
    typeof api.publish,
    'function',
    'feedback.js must expose publishing controls'
  )
  const state = freshState()
  const draft = api.createDraft(state, 'F-POS')
  assert.throws(() => api.publish(state, draft.id), /persetujuan/i)
  api.recordConsent(state, draft.id, {
    quote: draft.quote,
    displayName: 'Anonim',
    channel: 'Galeri testimoni demo',
    approved: true
  })
  assert.equal(api.canPublish(state, draft.id), true)
  api.publish(state, draft.id)
  assert.equal(state.testimonials[0].status, 'Tayang')
  api.updateDraft(state, draft.id, { quote: 'Kutipan baru' })
  assert.equal(api.canPublish(state, draft.id), false)
  assert.equal(
    state.testimonials[0].consent,
    null,
    'any version edit must clear prior consent'
  )
  api.updateDraft(state, draft.id, { quote: draft.quote })
  assert.equal(
    api.canPublish(state, draft.id),
    false,
    'restoring identical text does not restore revoked version consent'
  )
  assert.throws(() => api.publish(state, draft.id), /persetujuan/i)
})

test('local public gallery includes only active public fields and excludes revoked entries', () => {
  assert.equal(
    typeof api.publicGallery,
    'function',
    'feedback.js must expose a public-only gallery'
  )
  const state = freshState()
  const draft = api.createDraft(state, 'F-POS')
  api.recordConsent(state, draft.id, {
    quote: draft.quote,
    displayName: 'Anonim',
    channel: 'Galeri testimoni demo',
    approved: true
  })
  api.publish(state, draft.id)
  const cards = api.publicGallery(state, 'Galeri testimoni demo')
  assert.equal(cards.length, 1)
  assert.deepEqual(Object.keys(cards[0]).sort(), [
    'displayName',
    'product',
    'quote'
  ])
  assert.equal(cards[0].displayName, 'Anonim')
  api.withdraw(state, draft.id, 'Izin dicabut')
  assert.equal(api.publicGallery(state, 'Galeri testimoni demo').length, 0)
  assert.ok(
    state.testimonials[0].history.some(
      (entry) => entry.action === 'Izin dicabut'
    )
  )
})

test('public preview filters separately by the approved channel', () => {
  const state = freshState()
  state.feedback.push({
    id: 'F-SECOND',
    product: 'Balm demo',
    rating: 4,
    text: 'Teksturnya mudah dipakai.',
    status: 'Baru'
  })
  const first = api.createDraft(state, 'F-POS')
  const second = api.createDraft(state, 'F-SECOND')
  api.recordConsent(state, first.id, {
    quote: first.quote,
    displayName: 'Anonim',
    channel: 'Galeri testimoni demo',
    approved: true
  })
  api.recordConsent(state, second.id, {
    quote: second.quote,
    displayName: 'Tanpa nama',
    channel: 'Halaman produk demo',
    approved: true
  })
  api.publish(state, first.id)
  api.publish(state, second.id)
  assert.equal(api.publicGallery(state, 'Galeri testimoni demo').length, 1)
  assert.equal(
    api.publicGallery(state, 'Galeri testimoni demo')[0].product,
    'Sabun demo'
  )
  assert.equal(api.publicGallery(state, 'Halaman produk demo').length, 1)
})

test('classic-script overrides expose the feedback flow and require notes for completed follow-up', () => {
  const listeners = []
  const feedback = {
    id: 'F-UI',
    product: 'Sabun demo',
    date: '2026-12-06',
    category: 'Aroma',
    rating: 5,
    status: 'Baru',
    batch: 'BATCH-DEMO',
    text: 'Wangi herbal ringan.',
    note: ''
  }
  const state = {
    feedback: [feedback],
    testimonials: [
      {
        id: 'TM-REVOKED',
        feedbackId: 'F-UI',
        product: feedback.product,
        quote: feedback.text,
        displayName: 'Anonim',
        channel: 'Galeri testimoni demo',
        status: 'Dicabut',
        consent: null,
        history: [
          { action: 'Izin dicabut', note: 'Demo', at: new Date().toISOString() }
        ]
      }
    ]
  }
  const shown = []
  const context = {
    console,
    Date,
    Math,
    JSON,
    Array,
    Object,
    String,
    Number,
    Error,
    RegExp,
    state,
    page: 'Dashboard',
    feedbackFilter: 'Semua',
    document: {
      addEventListener: (type, fn, capture) =>
        listeners.push({ type, fn, capture }),
      getElementById: () => null,
      querySelector: () => null
    },
    FormData: class {
      constructor(form) {
        this.form = form
      }
      get(key) {
        return this.form.values && this.form.values[key]
      }
    },
    head: (title) => '<h1>' + title + '</h1>',
    esc: (value) => String(value),
    date: (value) => value,
    badge: (label) => '<b>' + label + '</b>',
    showModal: (title, html) => shown.push({ title, html }),
    toast: () => {},
    save: () => {},
    render: () => {},
    closeModal: () => {}
  }
  context.globalThis = context
  vm.runInNewContext(fs.readFileSync(sourcePath, 'utf8'), context, {
    filename: sourcePath
  })
  assert.equal(typeof context.feedbackPage, 'function')
  assert.match(context.feedbackPage(), /testimonialGalleryFilter/)
  context.newFeedback()
  assert.match(shown.at(-1).html, /feedbackIntakeForm/)
  assert.match(shown.at(-1).html, /name="rating"/)
  context.feedbackDetail('F-UI')
  assert.match(shown.at(-1).html, /data-feedback-id="F-UI"/)
  assert.match(shown.at(-1).html, /Buka riwayat izin dicabut/)

  const captureSubmit = listeners.find(
    (listener) => listener.type === 'submit' && listener.capture
  ).fn
  const invalidForm = {
    id: 'feedbackNoteForm',
    dataset: { feedbackId: 'F-UI' },
    values: { note: '  ', status: 'Ditindaklanjuti' }
  }
  const invalidEvent = {
    target: invalidForm,
    preventDefault() {
      this.prevented = true
    },
    stopImmediatePropagation() {
      this.stopped = true
    }
  }
  captureSubmit(invalidEvent)
  assert.equal(invalidEvent.prevented, true)
  assert.equal(invalidEvent.stopped, true)
  assert.equal(feedback.status, 'Baru')

  const validForm = {
    id: 'feedbackNoteForm',
    dataset: { feedbackId: 'F-UI' },
    values: { note: 'Tindak lanjut demo dicatat.', status: 'Ditindaklanjuti' }
  }
  captureSubmit({
    target: validForm,
    preventDefault() {},
    stopImmediatePropagation() {}
  })
  assert.equal(feedback.status, 'Ditindaklanjuti')
  assert.equal(feedback.note, 'Tindak lanjut demo dicatat.')
})
