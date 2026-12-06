(function (root, factory) {
  const api = factory()
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  if (root && root.document) api.mount(root)
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict'

  const MODULES = ['Order', 'Tugas', 'Stok', 'Pengadaan', 'Omzet', 'Kemitraan', 'Pelamar affiliate', 'Feedback', 'Tim']

  function routeFor(path) {
    return ({ '/login': 'login', '/activate': 'activate', '/admin': 'admin', '/': 'home' })[path] || 'not-found'
  }

  function tokenFromHash(hash) {
    const match = String(hash || '').match(/(?:^#|&)token=([^&]*)/)
    if (!match) return ''
    try { return decodeURIComponent(match[1].replace(/\+/g, ' ')) } catch { return '' }
  }

  function activateLink(origin, token) {
    return String(origin).replace(/\/$/, '') + '/activate#token=' + encodeURIComponent(String(token))
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch])
  }

  async function api(path, body, fetchImpl, method) {
    const request = fetchImpl || (typeof fetch === 'function' ? fetch : null)
    if (!request) throw new Error('Koneksi ke layanan akun tidak tersedia.')
    const verb = method || (body == null ? 'GET' : 'POST')
    let response
    try {
      response = await request(path, {
        method: verb,
        credentials: 'same-origin',
        headers: { Accept: 'application/json', ...(body == null ? {} : { 'Content-Type': 'application/json' }) },
        ...(body == null ? {} : { body: JSON.stringify(body) })
      })
    } catch {
      throw new Error('Layanan akun tidak dapat dihubungi. Coba lagi.')
    }
    let result
    try { result = await response.json() } catch { result = {} }
    if (!response.ok) throw new Error(typeof result.error === 'string' && result.error ? result.error : 'Permintaan tidak berhasil.')
    return result
  }

  function moduleChoices(selected) {
    const values = new Set(Array.isArray(selected) ? selected : [])
    return MODULES.map(name => `<label class="module-option"><input type="checkbox" name="modules" value="${escapeHtml(name)}" ${values.has(name) ? 'checked' : ''}><span>${escapeHtml(name)}</span></label>`).join('')
  }

  function alertHtml(message, kind) {
    return message ? `<p class="alert ${kind === 'success' ? 'success' : 'error'}" role="${kind === 'success' ? 'status' : 'alert'}">${escapeHtml(message)}</p>` : ''
  }

  function mount(win) {
    const doc = win.document
    const root = doc.getElementById('authRoot')
    if (!root) return
    let notice = ''
    let noticeKind = 'error'
    let busy = false
    const route = routeFor(win.location.pathname.replace(/\/$/, '') || '/')
    const setNotice = (message, kind) => { notice = message; noticeKind = kind || 'error' }
    const setTitle = value => { const title = doc.getElementById('pageTitle'); if (title) title.textContent = value }
    const renderMessage = (title, intro, content) => {
      setTitle(title)
      root.innerHTML = `<div class="eyebrow">AKUN SARALIE</div><h1 id="pageTitle" class="auth-title">${escapeHtml(title)}</h1><p class="intro">${escapeHtml(intro)}</p>${alertHtml(notice, noticeKind)}${content}`
    }
    const renderLogin = () => renderMessage('Masuk ke SARALIE', 'Gunakan akun kerja yang telah diaktifkan.', `<form class="auth-form" id="loginForm"><label class="field">Email<input name="email" type="email" autocomplete="username" inputmode="email" required maxlength="254"></label><label class="field">Kata sandi<input name="password" type="password" autocomplete="current-password" required></label><button class="primary" ${busy ? 'disabled' : ''}>Masuk</button></form>`)
    const renderActivate = () => {
      if (!tokenFromHash(win.location.hash)) return renderMessage('Aktifkan akun', 'Tautan aktivasi tidak lengkap atau sudah tidak berlaku.', '<p class="alert error" role="alert">Periksa tautan undangan yang diberikan administrator.</p><a class="secondary" href="/login">Ke halaman masuk</a>')
      renderMessage('Aktifkan akun', 'Buat kata sandi untuk mulai menggunakan ruang kerja.', `<form class="auth-form" id="activateForm"><label class="field">Kata sandi baru<input name="password" type="password" autocomplete="new-password" minlength="12" required></label><label class="field">Ulangi kata sandi<input name="confirm" type="password" autocomplete="new-password" minlength="12" required></label><button class="primary" ${busy ? 'disabled' : ''}>Aktifkan akun</button></form>`)
    }
    const renderAdmin = async () => {
      setTitle('Akun anggota')
      root.innerHTML = '<p class="muted">Memuat pengelolaan akun…</p>'
      try {
        const me = await api('/api/me')
        if (!me.admin) { setNotice('Halaman ini hanya untuk administrator.'); return renderLogin() }
        const data = await api('/api/users')
        renderMessage('Akun anggota', 'Undang anggota, pilih akses modul, dan kelola status akun.', `<div class="admin-head"><span class="muted">Akses administrator</span><button class="secondary small" data-action="logout">Keluar</button></div><form class="admin-form" id="inviteForm"><label class="field">Email anggota<input name="email" type="email" inputmode="email" maxlength="254" required></label><fieldset class="module-field"><legend>Modul yang boleh diakses</legend><div class="modules">${moduleChoices([])}</div></fieldset><button class="primary">Buat tautan undangan</button></form><div id="inviteResult"></div><h2 class="section-title">Daftar akun</h2><div class="user-list">${(Array.isArray(data.users) ? data.users : []).map(userCard).join('') || '<p class="empty">Belum ada akun anggota.</p>'}</div>`)
      } catch (error) {
        setNotice(error.message)
        renderLogin()
      }
    }
    function userCard(user) {
      const id = escapeHtml(user.id)
      return `<article class="user-card" data-user="${id}"><div class="user-top"><span class="user-email">${escapeHtml(user.email)}</span><span class="status ${user.active ? 'active' : ''}">${user.pending ? 'Menunggu aktivasi' : user.active ? 'Aktif' : 'Nonaktif'}${user.admin ? ' · Admin' : ''}</span></div><fieldset><legend>Akses modul</legend><div class="modules">${moduleChoices(user.modules)}</div></fieldset><div class="user-actions"><button class="secondary small" data-action="save-user">Simpan akses</button><button class="${user.active ? 'danger' : 'secondary'} small" data-action="toggle-user" data-active="${user.pending || user.active ? 'false' : 'true'}">${user.pending ? 'Batalkan undangan' : user.active ? 'Nonaktifkan' : 'Aktifkan'}</button><button class="secondary small" data-action="reset-user">Buat tautan reset</button></div><div class="link-box" hidden><input class="invite-link" readonly aria-label="Tautan aktivasi atau reset"><button class="secondary small" data-action="copy-link">Salin tautan</button></div></article>`
    }
    const showLink = (container, token) => {
      const box = container.querySelector('.link-box') || container
      const input = box.querySelector('.invite-link')
      if (!input) return
      input.value = activateLink(win.location.origin, token)
      box.hidden = false
      input.focus()
      input.select()
    }
    const showInvite = (token) => {
      const dest = doc.getElementById('inviteResult')
      dest.innerHTML = `<div class="alert success" role="status">Tautan dibuat. Berlaku 24 jam dan hanya dapat digunakan sekali. Tidak ada email yang dikirim.</div><div class="link-box"><input class="invite-link" readonly aria-label="Tautan aktivasi"><button class="secondary small" data-action="copy-link">Salin tautan</button></div>`
      showLink(dest, token)
    }
    const refreshAdmin = async () => { notice = ''; await renderAdmin() }

    if (route === 'login') {
      renderLogin()
      api('/api/me').then(me => { if (me && me.id) win.location.assign('/') }).catch(() => {})
    } else if (route === 'activate') renderActivate()
    else if (route === 'admin') renderAdmin()
    else if (route === 'home') {
      setTitle('Ruang kerja SARALIE')
      root.innerHTML = '<p class="muted">Akun aktif. Membuka ruang kerja…</p>'
      api('/api/me').then(me => { if (!me || !me.id) win.location.assign('/login') }).catch(() => win.location.assign('/login'))
    } else {
      setTitle('Halaman tidak ditemukan')
      root.innerHTML = '<div class="eyebrow">AKUN SARALIE</div><h1 class="auth-title">Halaman tidak ditemukan</h1><p class="intro">Alamat yang dibuka tidak tersedia.</p><a class="secondary" href="/login">Ke halaman masuk</a>'
    }

    root.addEventListener('submit', async event => {
      event.preventDefault()
      const form = event.target
      if (busy) return
      busy = true
      try {
        if (form.id === 'loginForm') {
          const fields = new FormData(form)
          await api('/api/login', { email: String(fields.get('email')).trim(), password: String(fields.get('password')) })
          await api('/api/me')
          win.location.assign('/')
        } else if (form.id === 'activateForm') {
          const fields = new FormData(form)
          const password = String(fields.get('password'))
          if (password !== String(fields.get('confirm'))) throw new Error('Kata sandi belum sama.')
          if (password.length < 12) throw new Error('Kata sandi minimal 12 karakter.')
          await api('/api/activate', { token: tokenFromHash(win.location.hash), password })
          win.history.replaceState(null, '', '/login')
          busy = false
          setNotice('Akun aktif. Silakan masuk dengan kata sandi baru.', 'success')
          renderLogin()
        } else if (form.id === 'inviteForm') {
          const fields = new FormData(form)
          const modules = fields.getAll('modules').map(String).filter(name => MODULES.includes(name))
          const result = await api('/api/users', { email: String(fields.get('email')).trim(), modules })
          if (!result.token) throw new Error('Tautan aktivasi tidak diterima dari layanan.')
          await renderAdmin()
          showInvite(result.token)
        }
      } catch (error) {
        busy = false
        setNotice(error.message)
        if (form.id === 'loginForm') renderLogin()
        else if (form.id === 'activateForm') renderActivate()
        else if (form.id === 'inviteForm') renderAdmin()
      } finally { busy = false }
    })

    root.addEventListener('click', async event => {
      const button = event.target.closest('[data-action]')
      if (!button || busy) return
      const action = button.dataset.action
      const card = button.closest('[data-user]')
      const container = button.closest('.link-box')?.parentElement || button.closest('#inviteResult')
      if (action === 'logout') {
        busy = true
        try { await api('/api/logout', {}); win.location.assign('/login') }
        catch (error) { setNotice(error.message); await renderAdmin() }
        finally { busy = false }
        return
      }
      if (action === 'copy-link') {
        const input = button.closest('.link-box')?.querySelector('.invite-link') || container?.querySelector('.invite-link')
        if (!input) return
        try { await win.navigator.clipboard.writeText(input.value); button.textContent = 'Tersalin' } catch { input.focus(); input.select(); button.textContent = 'Salin dengan Ctrl+C' }
        return
      }
      if (!card) return
      busy = true
      try {
        const id = card.dataset.user
        if (action === 'save-user') {
          const modules = [...card.querySelectorAll('input[name="modules"]:checked')].map(input => input.value).filter(name => MODULES.includes(name))
          await api('/api/users/' + encodeURIComponent(id), { modules }, null, 'PATCH')
          setNotice('Akses modul disimpan.', 'success')
          await refreshAdmin()
        } else if (action === 'toggle-user') {
          await api('/api/users/' + encodeURIComponent(id), { active: button.dataset.active === 'true' }, null, 'PATCH')
          setNotice('Status akun diperbarui.', 'success')
          await refreshAdmin()
        } else if (action === 'reset-user') {
          const result = await api('/api/users/' + encodeURIComponent(id) + '/reset', {})
          if (!result.token) throw new Error('Tautan reset tidak diterima dari layanan.')
          const existingNotice = card.querySelector('.link-notice')
          if (existingNotice) existingNotice.remove()
          card.insertAdjacentHTML('beforeend', '<p class="alert success link-notice" role="status">Tautan reset dibuat. Berlaku 24 jam, hanya dapat digunakan sekali. Tidak ada email yang dikirim.</p>')
          showLink(card, result.token)
        }
      } catch (error) { setNotice(error.message); await renderAdmin() }
      finally { busy = false }
    })

  }

  return { MODULES, routeFor, tokenFromHash, activateLink, escapeHtml, api, mount }
})
