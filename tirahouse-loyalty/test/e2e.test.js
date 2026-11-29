// End-to-end test of the punching flow and its anti-fraud rules, against a real server process.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3900 + Math.floor(Math.random() * 90);
const BASE = `http://localhost:${PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loyalty-test-'));
let server;

before(async () => {
  server = spawn(process.execPath, ['src/server.js'], {
    env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, ADMIN_PASSWORD: 'test-admin-123', SESSION_SECRET: 'x'.repeat(40), BASE_URL: BASE, APPLE_PASS_TYPE_ID: '', GOOGLE_ISSUER_ID: '' },
    stdio: 'pipe',
  });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`${BASE}/healthz`)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('server did not start');
});
after(() => {
  server?.kill();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

// Tiny cookie-jar client: one per "browser".
function client() {
  const jar = {};
  return async (method, url, body, { form } = {}) => {
    const headers = { cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') };
    let payload;
    if (form) {
      headers['content-type'] = 'application/x-www-form-urlencoded';
      payload = new URLSearchParams(body).toString();
    } else if (body) {
      headers['content-type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const res = await fetch(BASE + url, { method, headers, body: payload, redirect: 'manual' });
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(';');
      const i = kv.indexOf('=');
      jar[kv.slice(0, i)] = kv.slice(i + 1);
    }
    const type = res.headers.get('content-type') || '';
    return { status: res.status, headers: res.headers, body: type.includes('json') ? await res.json() : await res.text() };
  };
}

const admin = client();
const counter = client();
const stranger = client();
let customerId;

test('customer signs up and gets a card with pending welcome stamp', async () => {
  const c = client();
  const r = await c('POST', '/join', { name: 'سارة', phone: '٠٥٠١٢٣٤٥٦٧', lang: 'ar' }, { form: true });
  assert.equal(r.status, 303);
  const loc = r.headers.get('location');
  assert.match(loc, /^\/card\/[\w-]+/);
  const page = await c('GET', loc);
  assert.equal(page.status, 200);
  assert.match(page.body, /سارة/);
  assert.match(page.body, /1\/10/); // welcome stamp shown
  customerId = page.body.match(/class="mono">([A-Z2-9]{10})</)[1];

  const dup = await c('POST', '/join', { name: 'Someone', phone: '0501234567', lang: 'en' }, { form: true });
  assert.equal(dup.status, 400);
  assert.match(dup.body, /already has a card/);
});

test('admin login is required and wrong passwords are rejected', async () => {
  assert.equal((await stranger('GET', '/api/admin/overview')).status, 401);
  assert.equal((await stranger('POST', '/api/admin/login', { password: 'nope' })).status, 401);
  assert.equal((await admin('POST', '/api/admin/login', { password: 'test-admin-123' })).status, 200);
  assert.equal((await admin('GET', '/api/admin/overview')).status, 200);
});

test('admin creates a cashier and a manager; PINs must be unique', async () => {
  assert.equal((await admin('POST', '/api/admin/staff', { name: 'Ali', pin: '1111', role: 'staff' })).status, 200);
  assert.equal((await admin('POST', '/api/admin/staff', { name: 'Mona', pin: '9999', role: 'manager' })).status, 200);
  const dup = await admin('POST', '/api/admin/staff', { name: 'Dup', pin: '1111', role: 'staff' });
  assert.equal(dup.body.error, 'PIN_TAKEN');
});

test('an unapproved device cannot log in even with a valid PIN', async () => {
  assert.equal((await counter('GET', '/api/staff/status')).body.state, 'unregistered');
  const reg = await counter('POST', '/api/staff/register-device');
  assert.match(reg.body.pairingCode, /^[A-Z2-9]{6}$/);
  assert.equal((await counter('POST', '/api/staff/login', { pin: '1111' })).status, 403);
  // stamping without a session is impossible
  assert.equal((await stranger('POST', `/api/staff/customer/${customerId}/stamp`, { count: 1 })).status, 401);

  const devices = (await admin('GET', '/api/admin/devices')).body.devices;
  const dev = devices.find((d) => d.pairing_code === reg.body.pairingCode);
  assert.equal((await admin('PATCH', `/api/admin/devices/${dev.id}`, { status: 'approved', label: 'Counter iPad' })).status, 200);
  assert.equal((await counter('POST', '/api/staff/login', { pin: '0000' })).status, 401);
  assert.equal((await counter('POST', '/api/staff/login', { pin: '1111' })).status, 200);
  assert.equal((await counter('GET', '/api/staff/status')).body.state, 'ready');
});

test('first purchase unlocks the welcome stamp', async () => {
  const r = await counter('POST', `/api/staff/customer/${customerId}/stamp`, { count: 1 });
  assert.equal(r.status, 200);
  assert.equal(r.body.welcomeApplied, 1);
  assert.equal(r.body.customer.stamps, 2);
  assert.equal(r.body.customer.welcomePending, 0);
});

test('cooldown blocks a second punch; manager PIN overrides it', async () => {
  const blocked = await counter('POST', `/api/staff/customer/${customerId}/stamp`, { count: 1 });
  assert.equal(blocked.body.error, 'NEEDS_OVERRIDE');
  assert.deepEqual(blocked.body.reasons, ['cooldown']);

  const cashierPin = await counter('POST', `/api/staff/customer/${customerId}/stamp`, { count: 1, managerPin: '1111' });
  assert.equal(cashierPin.body.error, 'BAD_MANAGER_PIN'); // a cashier PIN is not a manager PIN

  const ok = await counter('POST', `/api/staff/customer/${customerId}/stamp`, { count: 2, managerPin: '9999' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.customer.stamps, 4);
});

test('max stamps per transaction requires a manager', async () => {
  const r = await counter('POST', `/api/staff/customer/${customerId}/stamp`, { count: 5, managerPin: '' });
  assert.equal(r.body.error, 'NEEDS_OVERRIDE');
  assert.ok(r.body.reasons.includes('max'));
});

test('receipt numbers cannot be reused', async () => {
  await admin('PUT', '/api/admin/settings', { cooldown_minutes: 0, require_receipt: 1 });
  const none = await counter('POST', `/api/staff/customer/${customerId}/stamp`, { count: 1 });
  assert.equal(none.body.error, 'RECEIPT_REQUIRED');
  assert.equal((await counter('POST', `/api/staff/customer/${customerId}/stamp`, { count: 1, receipt: 'inv-100' })).status, 200);
  const again = await counter('POST', `/api/staff/customer/${customerId}/stamp`, { count: 1, receipt: 'INV 100' });
  assert.equal(again.body.error, 'RECEIPT_USED');
});

test('reaching 10 stamps earns a reward; redeeming consumes it', async () => {
  let r;
  for (const n of [3, 3]) r = await counter('POST', `/api/staff/customer/${customerId}/stamp`, { count: n, receipt: `R${n}${Math.random()}` });
  // 5 + 3 + 3 = 11 → 1 reward, 1 stamp carried over
  assert.equal(r.body.earned, 1);
  assert.equal(r.body.customer.rewardsAvailable, 1);
  assert.equal(r.body.customer.stamps, 1);

  const red = await counter('POST', `/api/staff/customer/${customerId}/redeem`);
  assert.equal(red.body.customer.rewardsAvailable, 0);
  assert.equal((await counter('POST', `/api/staff/customer/${customerId}/redeem`)).body.error, 'NO_REWARD');
});

test('owner can reverse a punch from the audit log', async () => {
  const events = (await admin('GET', '/api/admin/events')).body.events;
  const last = events.find((e) => e.type === 'stamp' && e.amount === 3);
  assert.equal(last.staff_name, 'Ali');
  assert.equal(last.device_label, 'Counter iPad');
  assert.equal((await admin('POST', `/api/admin/events/${last.id}/reverse`)).status, 200);
  const c = (await admin('GET', `/api/admin/customers/${customerId}`)).body.customer;
  // 1 stamp − 3 → borrows back the (already redeemed) reward? No: rewards_available is 0, so clamps at 0.
  assert.equal(c.stamps, 0);
  assert.equal((await admin('POST', `/api/admin/events/${last.id}/reverse`)).body.error, 'ALREADY_REVERSED');
});

test('revoking a device kills its session immediately', async () => {
  const dev = (await admin('GET', '/api/admin/devices')).body.devices.find((d) => d.label === 'Counter iPad');
  await admin('PATCH', `/api/admin/devices/${dev.id}`, { status: 'revoked' });
  assert.equal((await counter('POST', `/api/staff/customer/${customerId}/stamp`, { count: 1, receipt: 'Z1' })).status, 401);
});

test('welcome stamps must be fewer than the card size', async () => {
  const r = await admin('PUT', '/api/admin/settings', { welcome_stamps: 10 });
  assert.equal(r.body.error, 'WELCOME_TOO_HIGH');
});

test('card artwork renders', async () => {
  const r = await fetch(`${BASE}/img/hero/2-1-10.png`);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/png');
  assert.equal((await fetch(`${BASE}/img/strip/9-5-10.png`)).status, 404);
});
