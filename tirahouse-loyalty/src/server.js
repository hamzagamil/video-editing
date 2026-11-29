import path from 'node:path';
import express from 'express';
import { appleEnabled, assertProductionSafety, config, googleEnabled } from './config.js';
import './db.js';
import { parseCookies } from './security.js';
import { publicRouter } from './routes/public.js';
import { staffRouter } from './routes/staff.js';
import { adminRouter } from './routes/admin.js';
import { appleRouter } from './apple/routes.js';
import { loadAppleCredentials } from './apple/certs.js';
import { ensureClass } from './google/wallet.js';

const app = express();
app.disable('x-powered-by');
if (config.trustProxy) app.set('trust proxy', 1);

app.use((req, res, next) => {
  req.cookies = parseCookies(req.headers.cookie);
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(self)',
  });
  next();
});

app.use('/static', express.static(path.join(config.root, 'public'), { maxAge: '1h' }));
app.use('/static/vendor', express.static(path.join(config.root, 'node_modules/jsqr/dist'), { maxAge: '7d' }));
app.use('/apple', appleRouter);
app.use(staffRouter);
app.use(adminRouter);
app.use(publicRouter);
app.get('/healthz', (req, res) => res.json({ ok: true }));

app.use((req, res) => res.status(404).send('Not found'));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send('Server error');
});

const problems = assertProductionSafety();
if (problems.length) {
  const msg = problems.map((p) => `  - ${p}`).join('\n');
  if (config.baseUrl.startsWith('https://')) {
    console.error(`Refusing to start with an unsafe configuration:\n${msg}`);
    process.exit(1);
  }
  console.warn(`[dev] configuration warnings:\n${msg}`);
}

if (appleEnabled()) {
  try {
    const { expiresAt } = loadAppleCredentials();
    console.log(`[apple] Pass Type ID certificate loaded (expires ${expiresAt.toISOString().slice(0, 10)})`);
  } catch (err) {
    console.error('[apple]', err.message);
  }
  if (!config.baseUrl.startsWith('https://')) console.warn('[apple] BASE_URL is not https — passes will be issued without live updates');
}
if (googleEnabled()) ensureClass().catch((err) => console.error('[google]', err.message));

app.listen(config.port, () => {
  console.log(`${config.brand.name} loyalty running on ${config.baseUrl} (port ${config.port})`);
  console.log(`  Apple Wallet: ${appleEnabled() ? 'on' : 'off'} · Google Wallet: ${googleEnabled() ? 'on' : 'off'}`);
});
