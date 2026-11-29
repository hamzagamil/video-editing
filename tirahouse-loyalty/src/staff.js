import { db } from './db.js';
import { LoyaltyError } from './loyalty.js';
import { checkPin, hashPin, randomCode, randomToken, sha256 } from './security.js';

// ---------------------------------------------------------------- staff members

const validPin = (pin) => /^\d{4,8}$/.test(String(pin || ''));

export function listStaff() {
  return db.prepare('SELECT id, name, role, active, created_at FROM staff ORDER BY active DESC, name').all();
}

export function findStaffByPin(pin, { role } = {}) {
  if (!validPin(pin)) return null;
  const rows = db.prepare('SELECT * FROM staff WHERE active = 1').all();
  for (const s of rows) {
    if (checkPin(pin, s.pin_hash) && (!role || s.role === role)) return s;
  }
  return null;
}

export function getStaff(id) {
  return db.prepare('SELECT * FROM staff WHERE id = ?').get(Number(id)) || null;
}

export function createStaff({ name, pin, role }) {
  const n = String(name || '').trim();
  if (n.length < 2 || n.length > 40) throw new LoyaltyError('INVALID_NAME');
  if (!validPin(pin)) throw new LoyaltyError('INVALID_PIN');
  if (!['staff', 'manager'].includes(role)) throw new LoyaltyError('INVALID_ROLE');
  // PINs identify the employee at login, so they must be unique.
  if (findStaffByPin(pin)) throw new LoyaltyError('PIN_TAKEN');
  const id = db.prepare('INSERT INTO staff (name, pin_hash, role, created_at) VALUES (?, ?, ?, ?)').run(n, hashPin(pin), role, Date.now()).lastInsertRowid;
  return getStaff(id);
}

export function updateStaff(id, { active, pin, role }) {
  const s = getStaff(id);
  if (!s) throw new LoyaltyError('NOT_FOUND');
  if (pin !== undefined && pin !== '') {
    if (!validPin(pin)) throw new LoyaltyError('INVALID_PIN');
    const other = findStaffByPin(pin);
    if (other && other.id !== s.id) throw new LoyaltyError('PIN_TAKEN');
    db.prepare('UPDATE staff SET pin_hash = ? WHERE id = ?').run(hashPin(pin), s.id);
  }
  if (role !== undefined) {
    if (!['staff', 'manager'].includes(role)) throw new LoyaltyError('INVALID_ROLE');
    db.prepare('UPDATE staff SET role = ? WHERE id = ?').run(role, s.id);
  }
  if (active !== undefined) db.prepare('UPDATE staff SET active = ? WHERE id = ?').run(active ? 1 : 0, s.id);
  return getStaff(id);
}

// ---------------------------------------------------------------- store devices
// A staff device must be approved by the owner before any PIN works on it.

export function createDeviceRequest(userAgent) {
  const token = randomToken(32);
  const pairingCode = randomCode(6);
  const id = db
    .prepare('INSERT INTO devices (token_hash, pairing_code, user_agent, created_at) VALUES (?, ?, ?, ?)')
    .run(sha256(token), pairingCode, String(userAgent || '').slice(0, 200), Date.now()).lastInsertRowid;
  return { token, device: getDevice(id) };
}

export function getDevice(id) {
  return db.prepare('SELECT id, pairing_code, label, user_agent, status, created_at, last_seen_at FROM devices WHERE id = ?').get(Number(id)) || null;
}

export function getDeviceByToken(token) {
  if (!token) return null;
  return db.prepare('SELECT id, pairing_code, label, user_agent, status, created_at, last_seen_at FROM devices WHERE token_hash = ?').get(sha256(token)) || null;
}

export function touchDevice(id) {
  db.prepare('UPDATE devices SET last_seen_at = ? WHERE id = ?').run(Date.now(), id);
}

export function listDevices() {
  return db
    .prepare("SELECT id, pairing_code, label, user_agent, status, created_at, last_seen_at FROM devices WHERE status != 'pending' OR created_at > ? ORDER BY status = 'pending' DESC, created_at DESC")
    .all(Date.now() - 24 * 3600_000);
}

export function setDeviceStatus(id, status, label) {
  const d = getDevice(id);
  if (!d) throw new LoyaltyError('NOT_FOUND');
  if (!['approved', 'revoked'].includes(status)) throw new LoyaltyError('INVALID_STATUS');
  db.prepare('UPDATE devices SET status = ?, label = COALESCE(?, label) WHERE id = ?').run(status, label ? String(label).slice(0, 40) : null, d.id);
  return getDevice(id);
}
