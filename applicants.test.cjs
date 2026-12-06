'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const { webcrypto } = require('node:crypto')

const modulePath = path.join(__dirname, 'applicants.js')
const source = fs.existsSync(modulePath) ? fs.readFileSync(modulePath, 'utf8') : ''
function moduleApi() {
  const window = {}
  const ctx = vm.createContext({ window, crypto: webcrypto, TextEncoder, TextDecoder, Blob, URL, URLSearchParams, btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary'), location: { search: '' }, console, document: { addEventListener() {} } })
  vm.runInContext(source, ctx)
  return window.SaralieApplicants
}

test('memvalidasi data pelamar wajib dan menghindari markup tersisip di form', () => {
  const api = moduleApi()
  assert.equal(api.validateApplicant({ name: 'Ayu Demo', contact: 'ayu@example.test', channel: 'Instagram', handle: '@ayu_demo', status: 'Baru', notes: 'Contoh' }).name, 'Ayu Demo')
  assert.throws(() => api.validateApplicant({ name: ' ', contact: '', channel: '', handle: '', status: 'Baru', notes: '' }), /nama/i)
  assert.equal(api.escapeHtml('<img onerror=x>'), '&lt;img onerror=x&gt;')
})

test('CV menerima PDF berheader benar sampai 5 MiB dan menolak tipe palsu atau terlalu besar', async () => {
  const api = moduleApi()
  const good = new Blob([new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55])], { type: 'application/pdf' })
  assert.equal((await api.validatePdf(good)).size, 8)
  await assert.rejects(api.validatePdf(new Blob(['bukan PDF'], { type: 'application/pdf' })), /PDF/i)
  await assert.rejects(api.validatePdf({ size: 5 * 1024 * 1024 + 1, type: 'application/pdf', slice: () => new Blob(['%PDF-']) }), /5 MB/i)
})

test('AES-GCM mengenkripsi biodata dan byte CV; sandi salah gagal membuka data', async () => {
  const api = moduleApi()
  const data = { name: 'Ayu Demo', contact: 'contoh', cv: 'JVBERi0x' }
  const sealed = await api.encryptRecord(data, 'frasa-demo-yang-panjang')
  assert.equal(typeof sealed.cipher, 'string')
  assert.notEqual(sealed.cipher, JSON.stringify(data))
  assert.deepEqual(JSON.parse(JSON.stringify(await api.decryptRecord(sealed, 'frasa-demo-yang-panjang'))), data)
  await assert.rejects(api.decryptRecord(sealed, 'frasa-salah'))
})

test('markup modul lokal berbahasa Indonesia hanya meminta sandi sesi dan menyediakan aksi pelamar', () => {
  const api = moduleApi()
  const html = api.applicantsPage()
  for (const text of ['Pelamar Affiliate', 'Sandi enkripsi', 'Simpan pelamar', 'Unggah CV PDF', 'Muat contoh', 'ayu@example.test']) assert.match(html, new RegExp(text, 'i'))
  // A control named "id" replaces the native form.id value in Chromium.
  assert.doesNotMatch(html, /<input[^>]*name="id"/)
  const row = api.personRow({ id: 'x', name: 'Ayu', contact: 'ayu@example.test', channel: 'Instagram', handle: '@ayu', status: 'Baru', notes: '', cv: { name: 'cv.pdf' } })
  assert.match(row, /Unduh CV/); assert.match(row, /Hapus CV/); assert.match(row, /data-app-edit="x"/)
  assert.doesNotMatch(html, /type=["']password["'][^>]*(?:value|autocomplete=["']current-password)/i)
})

test('namespace penyimpanan cocok dengan KEY demo dan QA serta PDF contoh valid', async () => {
  const demo = moduleApi()
  assert.equal(demo.dbName, 'saralie-applicants-saralie-local-demo-v1')
  const qaWindow = {}
  const ctx = vm.createContext({ window: qaWindow, crypto: webcrypto, TextEncoder, TextDecoder, Blob, URL, URLSearchParams, btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary'), location: { search: '?qa=manager' }, console, document: { addEventListener() {} } })
  vm.runInContext(source, ctx)
  assert.equal(qaWindow.SaralieApplicants.dbName, 'saralie-applicants-saralie-local-qa-manager-v1')
  assert.equal((await demo.validatePdf(demo.pdfExample())).type, 'application/pdf')
  assert.doesNotMatch(source, /localStorage/)
  assert.match(source, /indexedDB\.open/)
})

test('arsip produksi dipisah per access.id dan halaman ditolak bila modul tidak diberikan', () => {
  const window = { SaralieAccess: { production: () => true, can: () => false, id: 'staff:17' } }
  const ctx = vm.createContext({ window, crypto: webcrypto, TextEncoder, TextDecoder, Blob, URL, URLSearchParams, btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary'), location: { search: '' }, console, document: { addEventListener() {} } })
  vm.runInContext(source, ctx)
  assert.equal(window.SaralieApplicants.dbName, 'saralie-applicants-user-staff%3A17')
  assert.match(window.applicantsPage(), /Akses modul Pelamar Affiliate belum diberikan/)
})
