'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const test = require('node:test')

const file = path.join(__dirname, 'partnerships.js')
const source = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
function openPartnerships(model = {partnerships:[]}) {
  const listeners = []
  let modal = null
  const context = vm.createContext({
    Date, TextEncoder, TextDecoder, btoa, atob, console, state:model, page:'Kemitraan',
    document:{addEventListener:(type,fn,capture)=>listeners.push({type,fn,capture})},
    head:(title,sub,action='')=>`<header><h1>${title}</h1><p>${sub}</p>${action}</header>`,
    esc:(value)=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])),
    showModal(title,html){modal={title,html}}, closeModal(){}, saveDemoState(){}, render(){}, toast(){}
  })
  vm.runInContext(source, context, {filename:file})
  return {api:context.SARALIEPartnerships,context,listeners,model,get modal(){return modal}}
}

const partnerFields={type:'Distributor',name:'Toko Contoh',contactName:'Rina Demo',email:'rina@contoh.example.invalid',phone:'',notes:'Mitra fiktif untuk uji lokal.'}

test('create and edit distributors or affiliates with one valid email address',()=>{
  const {api,model}=openPartnerships()
  assert.equal(typeof api?.createPartner,'function','partnerships.js exposes the partner model')
  const first=api.createPartner(model,partnerFields)
  assert.equal(first.type,'Distributor')
  assert.equal(first.email,'rina@contoh.example.invalid')
  const affiliate=api.createPartner(model,{...partnerFields,type:'Affiliate',name:'Affiliate Contoh',email:'affiliate@example.invalid'})
  api.updatePartner(model,affiliate.id,{...partnerFields,type:'Affiliate',name:'Affiliate Diperbarui',email:'baru@example.invalid'})
  assert.equal(model.partnerships.length,2)
  assert.equal(model.partnerships[1].name,'Affiliate Diperbarui')
  const realContact=api.createPartner(model,{...partnerFields,name:'Butik Mitra',email:'rina@company.com'})
  assert.equal(realContact.email,'rina@company.com')
  assert.throws(()=>api.createPartner(model,{...partnerFields,email:'one@example.com, two@example.com'}),/satu alamat/i)
  assert.throws(()=>api.updatePartner(model,first.id,{...partnerFields,email:'one@example.com\r\nBcc: victim@example.com'}),/email/i)
  assert.throws(()=>api.createPartner(model,{...partnerFields,email:'rina@contoh.example.invalid'}),/sudah/i)
})

test('proposal draft is personal, editable, persistent, and marks terms as proposals',()=>{
  const {api,model}=openPartnerships()
  assert.equal(typeof api?.createDraft,'function','partnerships.js exposes draft creation')
  const partner=api.createPartner(model,partnerFields)
  const draft=api.createDraft(model,partner.id,'2026-12-06T00:00:00.000Z')
  assert.equal(draft.status,'Draf')
  assert.match(draft.subject,/Toko Contoh/)
  assert.match(draft.body,/Rina Demo/)
  assert.match(draft.offerLetter,/USULAN DEMO.*BELUM DISEPAKATI/s)
  assert.match(draft.agreementDraft,/Draf Perjanjian Kerja Sama/)
  assert.equal(api.getAttachments(partner,draft).length,2)
  const edited=api.updateDraft(model,partner.id,{subject:'Penawaran khusus Toko Contoh',body:'Halo Rina Demo, draf pribadi.',offerLetter:'Surat penawaran yang sudah diedit.',agreementDraft:'Perjanjian demo yang sudah diedit.'},'2026-12-06T01:00:00.000Z')
  assert.equal(edited.subject,'Penawaran khusus Toko Contoh')
  assert.equal(edited.offerLetter,'Surat penawaran yang sudah diedit.')
  assert.equal(edited.agreementDraft,'Perjanjian demo yang sudah diedit.')
  assert.throws(()=>api.updateDraft(model,partner.id,{subject:'Penawaran\nBcc: target@example.com'}),/subjek/i)
})

test('mailto is compose-only and the EML stays unsent with two UTF-8 attachments',()=>{
  const {api,model}=openPartnerships()
  assert.equal(typeof api?.buildEml,'function','partnerships.js exposes an unsent MIME builder')
  const partner=api.createPartner(model,partnerFields)
  const draft=api.createDraft(model,partner.id,'2026-12-06T00:00:00.000Z')
  draft.body='Halo Rina, penawaran untuk kemitraan sabun. Salam — SARALIE.'
  draft.offerLetter='SURAT PENAWARAN\nProduk: Sabun SARALIE 100 g\nHarga usulan: Rp 25.000 per unit.'
  draft.agreementDraft='DRAF PKS\nKomisi usulan 10% untuk transaksi selesai.'
  const mailto=api.buildMailto(partner,draft)
  assert.match(mailto,/^mailto:rina@contoh\.example\.invalid\?/)
  assert.match(decodeURIComponent(mailto),/subject=/i)
  const eml=api.buildEml(partner,draft,'boundary-test')
  assert.match(eml,/^X-Unsent: 1\r?\n/m)
  assert.match(eml,/Content-Type: multipart\/mixed/)
  const attachments=api.getAttachments(partner,draft)
  assert.equal(attachments.length,2)
  for(const item of attachments){
    assert.ok(eml.includes(`filename="${item.filename}"`))
    const encoded=eml.match(new RegExp(`filename="${item.filename}"[\\s\\S]*?Content-Transfer-Encoding: base64\\r?\\n\\r?\\n([A-Za-z0-9+/=\\r\\n]+?)\\r?\\n--boundary-test`))?.[1]
    assert.ok(encoded,`base64 content for ${item.filename} is present`)
    assert.equal(Buffer.from(encoded.replace(/\s/g,''),'base64').toString('utf8'),item.content)
  }
  assert.equal(attachments[0].filename,'Surat-Penawaran-SARALIE.txt')
  assert.equal(attachments[1].filename,'Draf-Perjanjian-Kerja-Sama-SARALIE.txt')
})

test('page is registered globally and offers local add, edit, draft, EML, and file actions',()=>{
  const opened=openPartnerships()
  const {api,context,listeners,model}=opened
  assert.equal(typeof context.partnershipsPage,'function','classic page renderer is global for shell.js')
  assert.match(context.partnershipsPage(),/Kemitraan/)
  const partner=api.createPartner(model,partnerFields)
  api.createDraft(model,partner.id,'2026-12-06T00:00:00.000Z')
  const page=context.partnershipsPage()
  for(const label of ['Tambah distributor atau affiliate','Edit mitra','Buka draf penawaran'])
    assert.ok(page.includes(label),`page includes ${label}`)
  const button={dataset:{partnershipDraft:partner.id},hasAttribute:(name)=>name==='data-partnership-draft'}
  listeners.find((item)=>item.type==='click').fn({target:{closest:()=>button}})
  for(const label of ['Unduh EML draf','Surat Penawaran','Draf Perjanjian Kerja Sama','Buka compose email'])
    assert.ok(opened.modal.html.includes(label),`draft modal includes ${label}`)
  assert.match(page,/Belum dikirim/)
})
