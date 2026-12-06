'use strict'

const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { DatabaseSync } = require('node:sqlite')

const SCRYPT = Object.freeze({ N: 16384, r: 8, p: 1, length: 64 })

function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password) > 1024)
    throw new TypeError('Kata sandi harus 12–1024 byte.')
  const salt = crypto.randomBytes(16)
  const key = crypto.scryptSync(password, salt, SCRYPT.length, {
    N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: 64 * 1024 * 1024
  })
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64url')}$${key.toString('base64url')}`
}

function verifyPassword(password, encoded) {
  if (typeof password !== 'string' || typeof encoded !== 'string' || Buffer.byteLength(password) > 1024) return false
  const parts = encoded.split('$')
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false
  const N = Number(parts[1]), r = Number(parts[2]), p = Number(parts[3])
  const salt = Buffer.from(parts[4], 'base64url'), expected = Buffer.from(parts[5], 'base64url')
  if (N !== SCRYPT.N || r !== SCRYPT.r || p !== SCRYPT.p || salt.length !== 16 || expected.length !== SCRYPT.length ||
      salt.toString('base64url') !== parts[4] || expected.toString('base64url') !== parts[5]) return false
  try {
    const actual = crypto.scryptSync(password, salt, expected.length, { N, r, p, maxmem: 64 * 1024 * 1024 })
    return crypto.timingSafeEqual(actual, expected)
  } catch { return false }
}

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : ''
}

function isEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function createAuthDb({ dataDir, adminEmail, adminHash, now = Date.now }) {
  if (!dataDir) throw new TypeError('SARALIE_DATA_DIR wajib diatur.')
  const directory = path.resolve(dataDir)
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 })
  try { fs.chmodSync(directory, 0o700) } catch {}
  const db = new DatabaseSync(path.join(directory, 'saralie-auth.sqlite'))
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT,
      active INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0,1)),
      admin INTEGER NOT NULL DEFAULT 0 CHECK (admin IN (0,1)),
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS grants (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      module TEXT NOT NULL,
      PRIMARY KEY (user_id, module)
    );
    CREATE TABLE IF NOT EXISTS invitations (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('invite','reset')),
      expires_at INTEGER NOT NULL,
      used_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS invitations_user_id ON invitations(user_id);
  `)

  const email = normalizeEmail(adminEmail)
  if (email || adminHash) {
    const parts = typeof adminHash === 'string' ? adminHash.split('$') : []
    const salt = Buffer.from(parts[4] || '', 'base64url'), key = Buffer.from(parts[5] || '', 'base64url')
    if (!isEmail(email) || parts.length !== 6 || parts[0] !== 'scrypt' || Number(parts[1]) !== SCRYPT.N || Number(parts[2]) !== SCRYPT.r || Number(parts[3]) !== SCRYPT.p || salt.length !== 16 || key.length !== SCRYPT.length || salt.toString('base64url') !== parts[4] || key.toString('base64url') !== parts[5])
      throw new TypeError('SARALIE_ADMIN_EMAIL/HASH tidak valid; gunakan hash scrypt dengan format yang didokumentasikan.')
    const count = db.prepare('SELECT count(*) AS count FROM users').get().count
    if (count === 0) {
      const existing = db.prepare('SELECT id FROM users WHERE email=?').get(email)
      if (existing) throw new Error('Email admin awal sudah memiliki akun non-admin.')
      const created = db.prepare('INSERT INTO users(email,password_hash,active,admin,created_at) VALUES(?,?,1,1,?)').run(email, adminHash, now())
      const id = Number(created.lastInsertRowid)
      const addGrant = db.prepare('INSERT INTO grants(user_id,module) VALUES(?,?)')
      for (const module of MODULE_LABELS) addGrant.run(id, module)
    } else {
      const existing = db.prepare('SELECT admin FROM users WHERE email=?').get(email)
      if (!existing || existing.admin !== 1) throw new Error('DB sudah berisi akun; email bootstrap harus cocok dengan admin yang ada.')
    }
  } else if (db.prepare('SELECT count(*) AS count FROM users').get().count === 0) {
    throw new TypeError('Database baru memerlukan SARALIE_ADMIN_EMAIL dan SARALIE_ADMIN_HASH.')
  }
  try { fs.chmodSync(path.join(directory, 'saralie-auth.sqlite'), 0o600) } catch {}
  return db
}

const MODULE_LABELS = Object.freeze([
  'Order', 'Tugas', 'Stok', 'Pengadaan', 'Omzet', 'Kemitraan',
  'Pelamar affiliate', 'Feedback', 'Tim'
])

module.exports = { createAuthDb, hashPassword, verifyPassword, normalizeEmail, isEmail, MODULE_LABELS }
