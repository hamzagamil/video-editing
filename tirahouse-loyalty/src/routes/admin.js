import express from 'express';
import QRCode from 'qrcode';
import { appleEnabled, config, googleEnabled } from '../config.js';
import { pickLang } from '../i18n.js';
import {
  adjustStamps, findCustomers, getCustomer, getSettings, LoyaltyError, publicCustomer, recentEvents, reverseStamp, stats, stripState, updateSettings,
} from '../loyalty.js';
import { createLimiter, safeEqual, setCookie, sign, verify } from '../security.js';
import { createStaff, getDeviceByToken, listDevices, listStaff, setDeviceStatus, updateStaff } from '../staff.js';
import { appShell } from '../views.js';
import { notifyWallets, refreshAllCards } from '../wallets.js';

export const adminRouter = express.Router();
const loginLimiter = createLimiter({ max: 5, windowMs: 15 * 60_000, lockMs: 15 * 60_000 });

adminRouter.get('/admin', (req, res) => {
  const lang = pickLang(req);
  if (req.query.lang) setCookie(res, 'lang', lang, { maxAgeSec: 365 * 86400 });
  res.send(appShell({ lang, app: 'admin', title: 'Admin', boot: { baseUrl: config.baseUrl } }));
});

const api = express.Router();
adminRouter.use('/api/admin', api);
api.use(express.json({ limit: '50kb' }));

const isAdmin = (req) => verify(req.cookies.adm)?.role === 'admin';

api.get('/session', (req, res) => res.json({ admin: isAdmin(req) }));

api.post('/login', (req, res) => {
  if (loginLimiter.blocked(req.ip)) return res.status(429).json({ error: 'LOCKED' });
  if (!config.adminPassword || !safeEqual(req.body?.password || '', config.adminPassword)) {
    loginLimiter.fail(req.ip);
    return res.status(401).json({ error: 'WRONG_PASSWORD' });
  }
  loginLimiter.reset(req.ip);
  setCookie(res, 'adm', sign({ role: 'admin', exp: Date.now() + 12 * 3600_000 }), { maxAgeSec: 12 * 3600, sameSite: 'Strict' });
  res.json({ ok: true });
});

api.post('/logout', (req, res) => {
  setCookie(res, 'adm', '', { maxAgeSec: 0, sameSite: 'Strict' });
  res.json({ ok: true });
});

api.use((req, res, next) => (isAdmin(req) ? next() : res.status(401).json({ error: 'UNAUTHORIZED' })));

function handle(res, fn) {
  return Promise.resolve()
    .then(fn)
    .catch((err) => {
      if (err instanceof LoyaltyError) return res.status(400).json({ error: err.code, ...err.data });
      console.error(err);
      res.status(500).json({ error: 'GENERIC' });
    });
}

api.get('/overview', (req, res) => {
  res.json({ stats: stats(), wallets: { apple: appleEnabled(), google: googleEnabled() }, baseUrl: config.baseUrl });
});

api.get('/customers', (req, res) => {
  const s = getSettings();
  res.json({ customers: findCustomers(req.query.q, 50).map((c) => ({ ...publicCustomer(c), strip: stripState(c, s.stamps_required) })) });
});

api.get('/customers/:id', (req, res) =>
  handle(res, async () => {
    const c = getCustomer(req.params.id);
    if (!c) return res.status(404).json({ error: 'NOT_FOUND' });
    const url = `${config.baseUrl}/card/${c.card_token}`;
    res.json({
      customer: { ...publicCustomer(c), strip: stripState(c, getSettings().stamps_required) },
      events: recentEvents({ customerId: c.id, limit: 200 }),
      cardUrl: url,
      cardQr: await QRCode.toString(url, { type: 'svg', margin: 1 }),
    });
  }),
);

api.post('/customers/:id/adjust', (req, res) =>
  handle(res, () => {
    const r = adjustStamps({ customerId: req.params.id, delta: req.body?.delta, note: req.body?.note });
    notifyWallets(r.customer);
    res.json({ ok: true });
  }),
);

api.get('/events', (req, res) => res.json({ events: recentEvents({ limit: 300 }) }));

api.post('/events/:id/reverse', (req, res) =>
  handle(res, () => {
    const r = reverseStamp({ eventId: req.params.id });
    notifyWallets(r.customer);
    res.json({ ok: true });
  }),
);

api.get('/staff', (req, res) => res.json({ staff: listStaff() }));
api.post('/staff', (req, res) =>
  handle(res, () => {
    const s = createStaff(req.body || {});
    res.json({ staff: { id: s.id, name: s.name, role: s.role, active: s.active } });
  }),
);
api.patch('/staff/:id', (req, res) =>
  handle(res, () => {
    updateStaff(req.params.id, req.body || {});
    res.json({ ok: true });
  }),
);

api.get('/devices', (req, res) => {
  const mine = getDeviceByToken(req.cookies.dev);
  res.json({ devices: listDevices(), currentDeviceId: mine?.id ?? null });
});
api.patch('/devices/:id', (req, res) =>
  handle(res, () => {
    setDeviceStatus(req.params.id, req.body?.status, req.body?.label);
    res.json({ ok: true });
  }),
);

api.get('/settings', (req, res) => res.json({ settings: getSettings() }));
api.put('/settings', (req, res) =>
  handle(res, () => {
    const r = updateSettings(req.body || {});
    if (r.cardLayoutChanged) refreshAllCards().catch((e) => console.error('[wallets] refresh failed', e));
    res.json({ settings: r.settings, refreshing: r.cardLayoutChanged });
  }),
);
