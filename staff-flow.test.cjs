'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createServer } = require('./auth-server.cjs')
const { hashPassword } = require('./auth-db.cjs')

test('alur stok melalui HTTP menyimpan perubahan dan mengikuti pencabutan izin',async t=>{
  const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'saralie-staff-flow-'))
  const origin='https://testing.invalid'
  const password='passphrase-fixture-only'
  const server=createServer({dataDir,origin,adminEmail:'owner@example.invalid',adminHash:hashPassword(password)})
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
  t.after(async()=>{
    await new Promise(ok=>server.close(ok))
    fs.rmSync(dataDir,{recursive:true,force:true})
  })
  const base='http://127.0.0.1:'+server.address().port
  const call=async(route,method='GET',cookie='',body)=>fetch(base+route,{method,redirect:'manual',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},body:body===undefined?undefined:JSON.stringify(body)})
  const login=async(email)=>{
    const res=await call('/api/login','POST','',{email,password})
    assert.equal(res.status,200)
    return res.headers.get('set-cookie').split(';')[0]
  }
  const admin=await login('owner@example.invalid')
  const email='inventory@example.invalid'
  const invite=await call('/api/users','POST',admin,{email,modules:['Stok']})
  assert.equal(invite.status,201)
  const {token}=await invite.json()
  assert.equal((await call('/api/activate','POST','',{token,password})).status,200)
  const staff=await login(email)
  assert.equal((await call('/admin','GET',staff)).status,403)
  const {state,version}=await (await call('/api/workspace','GET',staff)).json()
  assert.equal(state.team.length,0)
  assert.equal(state.orders.length,0)
  assert.ok(state.stock.length)
  state.stock[0].qty=32
  const saved=await call('/api/workspace','PUT',staff,{state,version})
  assert.equal(saved.status,200)
  assert.equal((await (await call('/api/workspace','GET',staff)).json()).state.stock[0].qty,32)
  const me=await (await call('/api/me','GET',staff)).json()
  assert.equal((await call('/api/users/'+me.id,'PATCH',admin,{modules:[]})).status,200)
  const after=await call('/api/workspace','GET',staff)
  if(after.status===200) assert.deepEqual((await after.json()).state.stock,[])
  else assert.equal(after.status,401)
})
