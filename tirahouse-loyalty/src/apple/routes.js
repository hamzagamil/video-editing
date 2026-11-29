import express from 'express';
import { config } from '../config.js';
import { db } from '../db.js';
import { getCustomer } from '../loyalty.js';
import { safeEqual } from '../security.js';
import { buildPkpass } from './pass.js';

// Apple Wallet web service: https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes
export const appleRouter = express.Router();
appleRouter.use(express.json({ limit: '100kb' }));

function authorizedCustomer(req) {
  if (req.params.passTypeId !== config.apple.passTypeId) return null;
  const c = getCustomer(req.params.serial);
  const header = req.get('authorization') || '';
  const token = header.startsWith('ApplePass ') ? header.slice(10) : '';
  if (!c || !token || !safeEqual(token, c.apple_auth_token)) return null;
  return c;
}

// Register a device to receive push notifications for a pass.
appleRouter.post('/v1/devices/:deviceId/registrations/:passTypeId/:serial', (req, res) => {
  const c = authorizedCustomer(req);
  if (!c) return res.sendStatus(401);
  const pushToken = String(req.body?.pushToken || '');
  if (!/^[0-9a-fA-F]{32,200}$/.test(pushToken)) return res.sendStatus(400);
  const deviceId = String(req.params.deviceId).slice(0, 200);
  const existing = db.prepare('SELECT 1 FROM apple_registrations WHERE device_library_id = ? AND serial = ?').get(deviceId, c.id);
  db.prepare(`INSERT INTO apple_registrations (device_library_id, push_token, serial, created_at) VALUES (?, ?, ?, ?)
              ON CONFLICT(device_library_id, serial) DO UPDATE SET push_token = excluded.push_token`).run(deviceId, pushToken, c.id, Date.now());
  res.sendStatus(existing ? 200 : 201);
});

// Serial numbers of passes on this device that changed since the given tag.
appleRouter.get('/v1/devices/:deviceId/registrations/:passTypeId', (req, res) => {
  if (req.params.passTypeId !== config.apple.passTypeId) return res.sendStatus(404);
  const since = Number(req.query.passesUpdatedSince || 0) || 0;
  const rows = db
    .prepare(`SELECT c.id, c.updated_at FROM apple_registrations r JOIN customers c ON c.id = r.serial
              WHERE r.device_library_id = ? AND c.updated_at > ?`)
    .all(String(req.params.deviceId), since);
  if (!rows.length) return res.sendStatus(204);
  res.json({ serialNumbers: rows.map((r) => r.id), lastUpdated: String(Math.max(...rows.map((r) => r.updated_at))) });
});

// Unregister.
appleRouter.delete('/v1/devices/:deviceId/registrations/:passTypeId/:serial', (req, res) => {
  const c = authorizedCustomer(req);
  if (!c) return res.sendStatus(401);
  db.prepare('DELETE FROM apple_registrations WHERE device_library_id = ? AND serial = ?').run(String(req.params.deviceId), c.id);
  res.sendStatus(200);
});

// Latest version of a pass.
appleRouter.get('/v1/passes/:passTypeId/:serial', (req, res) => {
  const c = authorizedCustomer(req);
  if (!c) return res.sendStatus(401);
  const lastModified = new Date(Math.floor(c.updated_at / 1000) * 1000);
  const ims = req.get('if-modified-since');
  if (ims && new Date(ims).getTime() >= lastModified.getTime()) return res.sendStatus(304);
  try {
    const buf = buildPkpass(c);
    res.set({ 'Content-Type': 'application/vnd.apple.pkpass', 'Last-Modified': lastModified.toUTCString(), 'Cache-Control': 'no-store' });
    res.send(buf);
  } catch (err) {
    console.error('[apple] pass build failed', err);
    res.sendStatus(500);
  }
});

// Error log from devices — very useful when debugging pass problems.
appleRouter.post('/v1/log', (req, res) => {
  for (const line of (req.body?.logs || []).slice(0, 50)) console.warn('[apple-wallet log]', String(line).slice(0, 500));
  res.sendStatus(200);
});
