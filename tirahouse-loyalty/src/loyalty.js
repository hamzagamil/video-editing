import { db, tx } from './db.js';
import { randomCode, randomToken } from './security.js';

export class LoyaltyError extends Error {
  constructor(code, data = {}) {
    super(code);
    this.code = code;
    this.data = data;
  }
}

// ---------------------------------------------------------------- settings

export const SETTING_DEFAULTS = {
  stamps_required: 10,
  welcome_stamps: 1,
  welcome_on_first_purchase: 1,
  cooldown_minutes: 10,
  max_stamps_per_tx: 3,
  require_receipt: 0,
  signups_open: 1,
  staff_daily_alert: 40,
  reward_ar: 'منتج مجاني من اختيارك',
  reward_en: 'A free item of your choice',
  terms_ar: 'ختم واحد لكل منتج مدفوع. البطاقة شخصية ولا يمكن استبدال المكافأة نقدًا.',
  terms_en: 'One stamp per paid item. The card is personal and rewards cannot be exchanged for cash.',
};

const INT_RULES = {
  stamps_required: [2, 30],
  welcome_stamps: [0, 29],
  welcome_on_first_purchase: [0, 1],
  cooldown_minutes: [0, 1440],
  max_stamps_per_tx: [1, 30],
  require_receipt: [0, 1],
  signups_open: [0, 1],
  staff_daily_alert: [0, 10000],
};

export function getSettings() {
  const out = { ...SETTING_DEFAULTS };
  for (const row of db.prepare('SELECT key, value FROM settings').all()) {
    if (!(row.key in out)) continue;
    out[row.key] = row.key in INT_RULES ? Number(row.value) : row.value;
  }
  return out;
}

export function updateSettings(input) {
  const current = getSettings();
  const next = { ...current };
  for (const [key, value] of Object.entries(input || {})) {
    if (!(key in SETTING_DEFAULTS)) continue;
    if (key in INT_RULES) {
      const n = Math.trunc(Number(value));
      const [min, max] = INT_RULES[key];
      if (!Number.isFinite(n) || n < min || n > max) throw new LoyaltyError('INVALID_SETTING', { key, min, max });
      next[key] = n;
    } else {
      const s = String(value ?? '').trim();
      if (!s || s.length > 500) throw new LoyaltyError('INVALID_SETTING', { key });
      next[key] = s;
    }
  }
  if (next.welcome_stamps >= next.stamps_required) {
    throw new LoyaltyError('WELCOME_TOO_HIGH', { max: next.stamps_required - 1 });
  }
  const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  tx(() => {
    for (const key of Object.keys(SETTING_DEFAULTS)) upsert.run(key, String(next[key]));
    if (next.stamps_required < current.stamps_required) {
      // Smaller card: roll any now-full cards into rewards.
      const t = now();
      for (const c of db.prepare('SELECT * FROM customers WHERE stamps >= ?').all(next.stamps_required)) {
        const r = applyDelta(c, 0, next.stamps_required);
        db.prepare('UPDATE customers SET stamps = ?, rewards_available = ?, updated_at = ? WHERE id = ?').run(r.stamps, r.rewards, t, c.id);
        if (r.earned > 0) logEvent({ customerId: c.id, type: 'reward_earned', amount: r.earned, actor: 'system', note: 'program size changed', at: t });
      }
      db.prepare('UPDATE customers SET welcome_pending = MIN(welcome_pending, MAX(0, ? - 1 - stamps))').run(next.stamps_required);
    }
  });
  return { settings: next, cardLayoutChanged: next.stamps_required !== current.stamps_required || next.reward_ar !== current.reward_ar || next.reward_en !== current.reward_en || next.terms_ar !== current.terms_ar || next.terms_en !== current.terms_en };
}

// ---------------------------------------------------------------- helpers

const ARABIC_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };

export function normalizePhone(raw) {
  let s = String(raw || '').replace(/[٠-٩۰-۹]/g, (d) => ARABIC_DIGITS[d]);
  const plus = s.trim().startsWith('+') || s.trim().startsWith('00');
  s = s.replace(/\D/g, '');
  if (s.startsWith('00')) s = s.slice(2);
  if (s.length < 8 || s.length > 15) return null;
  return (plus ? '+' : '') + s;
}

export function normalizeReceipt(raw) {
  const s = String(raw || '').replace(/[٠-٩۰-۹]/g, (d) => ARABIC_DIGITS[d]).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s ? s.slice(0, 64) : null;
}

const now = () => Date.now();

export function getCustomer(id) {
  return db.prepare('SELECT * FROM customers WHERE id = ?').get(String(id || '').trim().toUpperCase()) || null;
}
export function getCustomerByToken(token) {
  return db.prepare('SELECT * FROM customers WHERE card_token = ?').get(String(token || '')) || null;
}
export function findCustomers(q, limit = 20) {
  const term = String(q || '').trim();
  if (!term) {
    return db.prepare('SELECT * FROM customers ORDER BY updated_at DESC LIMIT ?').all(limit);
  }
  const phone = term.replace(/[٠-٩۰-۹]/g, (d) => ARABIC_DIGITS[d]).replace(/\D/g, '');
  return db
    .prepare(`SELECT * FROM customers WHERE id = ? OR name LIKE ? ${phone.length >= 3 ? 'OR phone LIKE ?' : ''} ORDER BY updated_at DESC LIMIT ?`)
    .all(...[term.toUpperCase(), `%${term}%`, ...(phone.length >= 3 ? [`%${phone}%`] : []), limit]);
}

function logEvent(e) {
  return db
    .prepare(`INSERT INTO events (customer_id, type, amount, staff_id, approver_id, device_id, actor, receipt, note, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(e.customerId, e.type, e.amount ?? 0, e.staffId ?? null, e.approverId ?? null, e.deviceId ?? null, e.actor || '', e.receipt ?? null, e.note || '', e.at ?? now())
    .lastInsertRowid;
}

// Applies a stamp delta (may be negative) and rolls full cards into rewards.
function applyDelta(c, delta, required) {
  let stamps = c.stamps + delta;
  let rewards = c.rewards_available;
  let earned = 0;
  while (stamps >= required) {
    stamps -= required;
    rewards++;
    earned++;
  }
  while (stamps < 0 && rewards > 0) {
    stamps += required;
    rewards--;
    earned--;
  }
  return { stamps: Math.max(0, stamps), rewards, earned };
}

// ---------------------------------------------------------------- customers

export function createCustomer({ name, phone, lang }) {
  const settings = getSettings();
  if (!settings.signups_open) throw new LoyaltyError('SIGNUPS_CLOSED');
  const cleanName = String(name || '').trim().replace(/\s+/g, ' ');
  if (cleanName.length < 2 || cleanName.length > 60) throw new LoyaltyError('INVALID_NAME');
  const cleanPhone = normalizePhone(phone);
  if (!cleanPhone) throw new LoyaltyError('INVALID_PHONE');
  if (db.prepare('SELECT 1 FROM customers WHERE phone = ?').get(cleanPhone)) throw new LoyaltyError('PHONE_EXISTS');

  const t = now();
  const welcome = settings.welcome_stamps;
  const pending = settings.welcome_on_first_purchase ? welcome : 0;
  const immediate = settings.welcome_on_first_purchase ? 0 : welcome;

  return tx(() => {
    let id;
    do id = randomCode(10);
    while (db.prepare('SELECT 1 FROM customers WHERE id = ?').get(id));
    db.prepare(`INSERT INTO customers (id, card_token, apple_auth_token, name, phone, lang, stamps, welcome_pending, total_stamps, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, randomToken(24), randomToken(24), cleanName, cleanPhone, lang === 'en' ? 'en' : 'ar', immediate, pending, immediate, t, t);
    logEvent({ customerId: id, type: 'signup', actor: 'customer', at: t });
    if (immediate) logEvent({ customerId: id, type: 'welcome', amount: immediate, actor: 'system', at: t });
    return getCustomer(id);
  });
}

// ---------------------------------------------------------------- punching

/**
 * Adds stamps from an authenticated staff session.
 * Anti-abuse rules (enforced server side, never in the browser):
 *   - per-card cooldown between punches
 *   - max stamps per transaction
 *   - optional unique receipt number per punch
 * A manager PIN (verified by the caller and passed as approverId) overrides cooldown / max.
 */
export function addStamps({ customerId, count, staffId, deviceId, receipt, approverId = null }) {
  const settings = getSettings();
  const n = Math.trunc(Number(count));
  if (!Number.isFinite(n) || n < 1 || n > 30) throw new LoyaltyError('INVALID_COUNT');

  const cleanReceipt = normalizeReceipt(receipt);
  if (settings.require_receipt && !cleanReceipt) throw new LoyaltyError('RECEIPT_REQUIRED');

  return tx(() => {
    const c = getCustomer(customerId);
    if (!c) throw new LoyaltyError('NOT_FOUND');

    const t = now();
    const reasons = [];
    if (n > settings.max_stamps_per_tx) reasons.push('max');
    let waitMinutes = 0;
    if (settings.cooldown_minutes > 0 && c.last_stamp_at) {
      const until = c.last_stamp_at + settings.cooldown_minutes * 60_000;
      if (until > t) {
        reasons.push('cooldown');
        waitMinutes = Math.ceil((until - t) / 60_000);
      }
    }
    if (reasons.length && !approverId) {
      throw new LoyaltyError('NEEDS_OVERRIDE', { reasons, waitMinutes, max: settings.max_stamps_per_tx });
    }
    if (cleanReceipt && db.prepare("SELECT 1 FROM events WHERE receipt = ? AND type = 'stamp'").get(cleanReceipt)) {
      throw new LoyaltyError('RECEIPT_USED');
    }

    let delta = n;
    let welcomeApplied = 0;
    if (c.welcome_pending > 0) {
      welcomeApplied = c.welcome_pending;
      delta += welcomeApplied;
      logEvent({ customerId: c.id, type: 'welcome', amount: welcomeApplied, staffId, deviceId, actor: 'staff', at: t, note: 'unlocked by first purchase' });
    }
    const r = applyDelta(c, delta, settings.stamps_required);
    db.prepare(`UPDATE customers SET stamps = ?, rewards_available = ?, welcome_pending = 0, total_stamps = total_stamps + ?, last_stamp_at = ?, updated_at = ? WHERE id = ?`)
      .run(r.stamps, r.rewards, delta, t, t, c.id);
    const eventId = logEvent({
      customerId: c.id, type: 'stamp', amount: n, staffId, approverId, deviceId, actor: 'staff', receipt: cleanReceipt, at: t,
      note: approverId ? `override: ${reasons.join(',')}` : '',
    });
    if (r.earned > 0) logEvent({ customerId: c.id, type: 'reward_earned', amount: r.earned, staffId, deviceId, actor: 'system', at: t });
    return { customer: getCustomer(c.id), earned: r.earned, welcomeApplied, eventId };
  });
}

export function redeemReward({ customerId, staffId, deviceId }) {
  return tx(() => {
    const c = getCustomer(customerId);
    if (!c) throw new LoyaltyError('NOT_FOUND');
    if (c.rewards_available < 1) throw new LoyaltyError('NO_REWARD');
    const t = now();
    db.prepare('UPDATE customers SET rewards_available = rewards_available - 1, rewards_redeemed = rewards_redeemed + 1, updated_at = ? WHERE id = ?').run(t, c.id);
    logEvent({ customerId: c.id, type: 'redeem', amount: 1, staffId, deviceId, actor: 'staff', at: t });
    return { customer: getCustomer(c.id) };
  });
}

// Owner-only manual correction.
export function adjustStamps({ customerId, delta, note }) {
  const d = Math.trunc(Number(delta));
  if (!Number.isFinite(d) || d === 0 || Math.abs(d) > 100) throw new LoyaltyError('INVALID_COUNT');
  const settings = getSettings();
  return tx(() => {
    const c = getCustomer(customerId);
    if (!c) throw new LoyaltyError('NOT_FOUND');
    const t = now();
    const r = applyDelta(c, d, settings.stamps_required);
    db.prepare('UPDATE customers SET stamps = ?, rewards_available = ?, total_stamps = MAX(0, total_stamps + ?), updated_at = ? WHERE id = ?')
      .run(r.stamps, r.rewards, d, t, c.id);
    logEvent({ customerId: c.id, type: 'adjust', amount: d, actor: 'admin', note: String(note || '').slice(0, 200), at: t });
    return { customer: getCustomer(c.id) };
  });
}

// Owner-only: undo a staff punch (e.g. a suspicious one found in the audit log).
export function reverseStamp({ eventId }) {
  const settings = getSettings();
  return tx(() => {
    const e = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(eventId));
    if (!e || e.type !== 'stamp') throw new LoyaltyError('NOT_FOUND');
    if (e.reversed_by) throw new LoyaltyError('ALREADY_REVERSED');
    const c = getCustomer(e.customer_id);
    const t = now();
    const r = applyDelta(c, -e.amount, settings.stamps_required);
    db.prepare('UPDATE customers SET stamps = ?, rewards_available = ?, total_stamps = MAX(0, total_stamps - ?), updated_at = ? WHERE id = ?')
      .run(r.stamps, r.rewards, e.amount, t, c.id);
    const revId = logEvent({ customerId: c.id, type: 'reverse', amount: -e.amount, actor: 'admin', note: `reverses #${e.id}`, at: t });
    db.prepare('UPDATE events SET reversed_by = ? WHERE id = ?').run(revId, e.id);
    return { customer: getCustomer(c.id) };
  });
}

// ---------------------------------------------------------------- reporting

export function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function stats() {
  const since = startOfToday();
  const settings = getSettings();
  const one = (sql, ...a) => Object.values(db.prepare(sql).get(...a))[0] ?? 0;
  const perStaff = db
    .prepare(`SELECT s.id, s.name, COALESCE(SUM(CASE WHEN e.type='stamp' AND e.reversed_by IS NULL THEN e.amount END),0) AS stamps,
                     COUNT(CASE WHEN e.type='stamp' AND e.approver_id IS NOT NULL THEN 1 END) AS overrides,
                     COUNT(CASE WHEN e.type='redeem' THEN 1 END) AS redeems
              FROM staff s LEFT JOIN events e ON e.staff_id = s.id AND e.created_at >= ?
              GROUP BY s.id ORDER BY stamps DESC`)
    .all(since)
    .map((r) => ({ ...r, flagged: settings.staff_daily_alert > 0 && r.stamps >= settings.staff_daily_alert }));
  return {
    customers: one('SELECT COUNT(*) FROM customers'),
    newToday: one('SELECT COUNT(*) FROM customers WHERE created_at >= ?', since),
    stampsToday: one("SELECT COALESCE(SUM(amount),0) FROM events WHERE type='stamp' AND reversed_by IS NULL AND created_at >= ?", since),
    redeemedToday: one("SELECT COUNT(*) FROM events WHERE type='redeem' AND created_at >= ?", since),
    rewardsOutstanding: one('SELECT COALESCE(SUM(rewards_available),0) FROM customers'),
    rewardsRedeemedTotal: one('SELECT COALESCE(SUM(rewards_redeemed),0) FROM customers'),
    overridesToday: one("SELECT COUNT(*) FROM events WHERE type='stamp' AND approver_id IS NOT NULL AND created_at >= ?", since),
    perStaff,
  };
}

export function recentEvents({ limit = 100, customerId } = {}) {
  return db
    .prepare(`SELECT e.*, c.name AS customer_name, c.phone AS customer_phone, s.name AS staff_name, a.name AS approver_name, d.label AS device_label
              FROM events e
              JOIN customers c ON c.id = e.customer_id
              LEFT JOIN staff s ON s.id = e.staff_id
              LEFT JOIN staff a ON a.id = e.approver_id
              LEFT JOIN devices d ON d.id = e.device_id
              ${customerId ? 'WHERE e.customer_id = ?' : ''}
              ORDER BY e.id DESC LIMIT ?`)
    .all(...(customerId ? [customerId, limit] : [limit]));
}

/** Stamp numbers to draw on the card, clamped to the current program size. */
export function stripState(c, total) {
  const filled = Math.min(c.stamps, total);
  const pending = Math.min(c.welcome_pending, total - filled);
  return { filled, pending, total, shown: filled + pending };
}

export function publicCustomer(c) {
  if (!c) return null;
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    stamps: c.stamps,
    welcomePending: c.welcome_pending,
    rewardsAvailable: c.rewards_available,
    rewardsRedeemed: c.rewards_redeemed,
    totalStamps: c.total_stamps,
    lastStampAt: c.last_stamp_at,
    createdAt: c.created_at,
  };
}
