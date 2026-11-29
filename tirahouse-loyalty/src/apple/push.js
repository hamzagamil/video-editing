import http2 from 'node:http2';
import { config } from '../config.js';
import { db } from '../db.js';
import { loadAppleCredentials } from './certs.js';

let session = null;

function getSession() {
  if (session && !session.closed && !session.destroyed) return session;
  const { certPem, keyPem } = loadAppleCredentials();
  // Wallet pass updates are sent with the Pass Type ID certificate (certificate-based APNs).
  session = http2.connect(config.apple.apnsHost, { cert: certPem, key: keyPem });
  session.on('error', (err) => {
    console.error('[apns] session error', err.message);
    session = null;
  });
  session.on('goaway', () => {
    session = null;
  });
  session.setTimeout(5 * 60_000, () => session?.close());
  return session;
}

function sendOne(pushToken) {
  return new Promise((resolve) => {
    let s;
    try {
      s = getSession();
    } catch (err) {
      resolve({ status: 0, error: err.message });
      return;
    }
    const req = s.request({
      ':method': 'POST',
      ':path': `/3/device/${pushToken}`,
      'apns-topic': config.apple.passTypeId,
      'content-type': 'application/json',
    });
    let status = 0;
    let body = '';
    req.setTimeout(10_000, () => req.close(http2.constants.NGHTTP2_CANCEL));
    req.on('response', (h) => (status = h[':status']));
    req.on('data', (d) => (body += d));
    req.on('end', () => resolve({ status, body }));
    req.on('error', (err) => resolve({ status: 0, error: err.message }));
    req.end('{}');
  });
}

/** Tells every iPhone holding this pass to fetch the latest version. */
export async function pushPassUpdate(serial) {
  const regs = db.prepare('SELECT DISTINCT push_token FROM apple_registrations WHERE serial = ?').all(serial);
  for (const { push_token } of regs) {
    const r = await sendOne(push_token);
    if (r.status === 410 || (r.status === 400 && /BadDeviceToken/.test(r.body || ''))) {
      db.prepare('DELETE FROM apple_registrations WHERE push_token = ?').run(push_token);
    } else if (r.status !== 200) {
      console.warn(`[apns] push for ${serial} failed: ${r.status} ${r.body || r.error || ''}`);
    }
  }
  return regs.length;
}
