import express from 'express';
import QRCode from 'qrcode';
import { config } from '../config.js';
import { pickLang } from '../i18n.js';
import { addStamps, findCustomers, getCustomer, getSettings, LoyaltyError, publicCustomer, redeemReward, stripState } from '../loyalty.js';
import { createLimiter, setCookie, sign, verify } from '../security.js';
import { createDeviceRequest, findStaffByPin, getDeviceByToken, getStaff, touchDevice } from '../staff.js';
import { appShell } from '../views.js';
import { notifyWallets } from '../wallets.js';

export const staffRouter = express.Router();
const pinLimiter = createLimiter({ max: 5, windowMs: 10 * 60_000, lockMs: 10 * 60_000 });
const SESSION_HOURS = 12;

staffRouter.get('/staff', (req, res) => {
  const lang = pickLang(req);
  if (req.query.lang) setCookie(res, 'lang', lang, { maxAgeSec: 365 * 86400 });
  res.send(appShell({ lang, app: 'staff', title: 'Counter' }));
});

const api = express.Router();
staffRouter.use('/api/staff', api);
api.use(express.json({ limit: '20kb' }));

function currentDevice(req) {
  return getDeviceByToken(req.cookies.dev);
}

// Status drives what the staff screen shows: register → wait for approval → PIN → scanner.
api.get('/status', (req, res) => {
  const device = currentDevice(req);
  if (!device) return res.json({ state: 'unregistered' });
  if (device.status === 'pending') return res.json({ state: 'pending', pairingCode: device.pairing_code });
  if (device.status === 'revoked') return res.json({ state: 'revoked' });
  const session = verify(req.cookies.stf);
  const staff = session && session.deviceId === device.id ? getStaff(session.staffId) : null;
  if (!staff || !staff.active) return res.json({ state: 'locked' });
  const s = getSettings();
  res.json({
    state: 'ready',
    staff: { id: staff.id, name: staff.name, role: staff.role },
    settings: { stampsRequired: s.stamps_required, maxPerTx: s.max_stamps_per_tx, requireReceipt: Boolean(s.require_receipt) },
  });
});

api.post('/register-device', (req, res) => {
  const existing = currentDevice(req);
  if (existing && existing.status !== 'revoked') return res.json({ pairingCode: existing.pairing_code });
  const { token, device } = createDeviceRequest(req.get('user-agent'));
  setCookie(res, 'dev', token, { maxAgeSec: 5 * 365 * 86400, sameSite: 'Strict' });
  res.json({ pairingCode: device.pairing_code });
});

api.post('/login', (req, res) => {
  const device = currentDevice(req);
  if (!device || device.status !== 'approved') return res.status(403).json({ error: 'DEVICE_NOT_APPROVED' });
  const key = `dev:${device.id}`;
  if (pinLimiter.blocked(key)) return res.status(429).json({ error: 'LOCKED' });
  const staff = findStaffByPin(req.body?.pin);
  if (!staff) {
    pinLimiter.fail(key);
    return res.status(401).json({ error: 'WRONG_PIN' });
  }
  pinLimiter.reset(key);
  touchDevice(device.id);
  setCookie(res, 'stf', sign({ staffId: staff.id, deviceId: device.id, exp: Date.now() + SESSION_HOURS * 3600_000 }), { maxAgeSec: SESSION_HOURS * 3600, sameSite: 'Strict' });
  res.json({ ok: true });
});

api.post('/logout', (req, res) => {
  setCookie(res, 'stf', '', { maxAgeSec: 0, sameSite: 'Strict' });
  res.json({ ok: true });
});

// Everything below requires: approved device + valid staff session bound to that device.
function requireStaff(req, res, next) {
  const device = currentDevice(req);
  const session = verify(req.cookies.stf);
  const staff = session ? getStaff(session.staffId) : null;
  if (!device || device.status !== 'approved' || !session || session.deviceId !== device.id || !staff || !staff.active) {
    return res.status(401).json({ error: 'UNAUTHORIZED' });
  }
  req.device = device;
  req.staff = staff;
  touchDevice(device.id);
  next();
}

const view = (c) => {
  const s = getSettings();
  return { ...publicCustomer(c), stampsRequired: s.stamps_required, strip: stripState(c, s.stamps_required) };
};

function handle(res, fn) {
  try {
    return fn();
  } catch (err) {
    if (err instanceof LoyaltyError) return res.status(400).json({ error: err.code, ...err.data });
    console.error(err);
    return res.status(500).json({ error: 'GENERIC' });
  }
}

api.get('/customer/:id', requireStaff, (req, res) => {
  const c = getCustomer(req.params.id);
  if (!c) return res.status(404).json({ error: 'NOT_FOUND' });
  res.json({ customer: view(c) });
});

api.get('/search', requireStaff, (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 3) return res.json({ results: [] });
  res.json({ results: findCustomers(q, 10).map(view) });
});

api.post('/customer/:id/stamp', requireStaff, (req, res) =>
  handle(res, () => {
    let approverId = null;
    if (req.body?.managerPin) {
      const key = `mgr:${req.device.id}`;
      if (pinLimiter.blocked(key)) return res.status(429).json({ error: 'LOCKED' });
      const manager = findStaffByPin(req.body.managerPin, { role: 'manager' });
      if (!manager) {
        pinLimiter.fail(key);
        return res.status(403).json({ error: 'BAD_MANAGER_PIN' });
      }
      pinLimiter.reset(key);
      approverId = manager.id;
    }
    const r = addStamps({
      customerId: req.params.id,
      count: req.body?.count,
      receipt: req.body?.receipt,
      staffId: req.staff.id,
      deviceId: req.device.id,
      approverId,
    });
    notifyWallets(r.customer, { rewardEarned: r.earned > 0 });
    res.json({ customer: view(r.customer), earned: r.earned, welcomeApplied: r.welcomeApplied });
  }),
);

api.post('/customer/:id/redeem', requireStaff, (req, res) =>
  handle(res, () => {
    const r = redeemReward({ customerId: req.params.id, staffId: req.staff.id, deviceId: req.device.id });
    notifyWallets(r.customer);
    res.json({ customer: view(r.customer) });
  }),
);

// QR of the customer's card page, so staff can help a customer re-open / re-add their card.
api.get('/customer/:id/link', requireStaff, async (req, res) => {
  const c = getCustomer(req.params.id);
  if (!c) return res.status(404).json({ error: 'NOT_FOUND' });
  const url = `${config.baseUrl}/card/${c.card_token}`;
  res.json({ url, qr: await QRCode.toString(url, { type: 'svg', margin: 1 }) });
});
