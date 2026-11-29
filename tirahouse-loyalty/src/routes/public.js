import express from 'express';
import { appleEnabled, googleEnabled } from '../config.js';
import { pickLang, dict } from '../i18n.js';
import { createCustomer, getCustomerByToken, getSettings, LoyaltyError } from '../loyalty.js';
import { createLimiter, setCookie } from '../security.js';
import { cardPage, messagePage, posterPage, signupPage } from '../views.js';
import { buildPkpass } from '../apple/pass.js';
import { saveUrl } from '../google/wallet.js';
import { googleLogoPng, heroPng, iconPng, stripPng } from '../images.js';

export const publicRouter = express.Router();
const signupLimiter = createLimiter({ max: 10, windowMs: 60 * 60_000, lockMs: 60 * 60_000 });

publicRouter.use((req, res, next) => {
  req.lang = pickLang(req);
  if (req.query.lang) setCookie(res, 'lang', req.lang, { maxAgeSec: 365 * 86400 });
  next();
});

publicRouter.get('/', (req, res) => {
  res.send(signupPage({ lang: req.lang, settings: getSettings() }));
});

publicRouter.post('/join', express.urlencoded({ extended: false, limit: '10kb' }), (req, res) => {
  const lang = req.body.lang === 'en' ? 'en' : 'ar';
  const values = { name: req.body.name, phone: req.body.phone };
  if (req.body.website) return res.redirect(303, '/'); // honeypot: bots fill hidden fields
  if (signupLimiter.blocked(req.ip)) return res.status(429).send(signupPage({ lang, settings: getSettings(), error: 'TOO_MANY', values }));
  try {
    const c = createCustomer({ name: req.body.name, phone: req.body.phone, lang });
    signupLimiter.fail(req.ip); // counts sign-ups per IP, not only failures
    res.redirect(303, `/card/${c.card_token}?lang=${lang}`);
  } catch (err) {
    if (!(err instanceof LoyaltyError)) throw err;
    res.status(400).send(signupPage({ lang, settings: getSettings(), error: err.code, values }));
  }
});

function loadCard(req, res) {
  const c = getCustomerByToken(req.params.token);
  if (!c) {
    res.status(404).send(messagePage({ lang: req.lang, title: dict[req.lang].notFound, message: '' }));
    return null;
  }
  return c;
}

publicRouter.get('/card/:token', async (req, res) => {
  const c = loadCard(req, res);
  if (!c) return;
  res.set('Cache-Control', 'no-store');
  res.send(await cardPage({ lang: req.lang, customer: c, settings: getSettings(), appleOn: appleEnabled(), googleOn: googleEnabled() }));
});

publicRouter.get('/card/:token/apple.pkpass', (req, res) => {
  const c = loadCard(req, res);
  if (!c) return;
  if (!appleEnabled()) return res.sendStatus(404);
  res.set({ 'Content-Type': 'application/vnd.apple.pkpass', 'Content-Disposition': `attachment; filename="tirahouse-${c.id}.pkpass"`, 'Cache-Control': 'no-store' });
  res.send(buildPkpass(c));
});

publicRouter.get('/card/:token/google', (req, res) => {
  const c = loadCard(req, res);
  if (!c) return;
  if (!googleEnabled()) return res.sendStatus(404);
  res.redirect(302, saveUrl(c));
});

publicRouter.get('/poster', async (req, res) => {
  res.send(await posterPage({ lang: req.lang, settings: getSettings() }));
});

// ---------------------------------------------------------------- images (public, no personal data)

const png = (res, buf, maxAge = 86400) => res.set({ 'Content-Type': 'image/png', 'Cache-Control': `public, max-age=${maxAge}` }).send(buf);
const stripParams = (req) => {
  const [filled, pending, total] = [req.params.f, req.params.p, req.params.t].map((x) => Math.trunc(Number(x)));
  if (![filled, pending, total].every(Number.isFinite) || total < 2 || total > 30 || filled < 0 || pending < 0 || filled + pending > total) return null;
  return { filled, pending, total };
};

publicRouter.get('/img/strip/:f-:p-:t.png', (req, res) => {
  const p = stripParams(req);
  if (!p) return res.sendStatus(404);
  png(res, stripPng({ ...p, scale: 2 }));
});
publicRouter.get('/img/hero/:f-:p-:t.png', (req, res) => {
  const p = stripParams(req);
  if (!p) return res.sendStatus(404);
  png(res, heroPng(p));
});
publicRouter.get('/img/icon.png', (req, res) => png(res, iconPng(3)));
publicRouter.get('/img/google-logo.png', (req, res) => png(res, googleLogoPng()));
