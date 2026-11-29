import crypto from 'node:crypto';
import fs from 'node:fs';
import { config, googleEnabled } from '../config.js';
import { getSettings, stripState } from '../loyalty.js';

const API = 'https://walletobjects.googleapis.com/walletobjects/v1';
let serviceAccount = null;
let token = { value: '', exp: 0 };

function sa() {
  if (!serviceAccount) serviceAccount = JSON.parse(fs.readFileSync(config.google.serviceAccountPath, 'utf8'));
  return serviceAccount;
}

function signJwt(payload) {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const data = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc(payload)}`;
  const sig = crypto.sign('RSA-SHA256', Buffer.from(data), sa().private_key).toString('base64url');
  return `${data}.${sig}`;
}

async function accessToken() {
  if (token.value && token.exp > Date.now() + 60_000) return token.value;
  const iat = Math.floor(Date.now() / 1000);
  const assertion = signJwt({
    iss: sa().client_email,
    scope: 'https://www.googleapis.com/auth/wallet_object.issuer',
    aud: 'https://oauth2.googleapis.com/token',
    iat,
    exp: iat + 3600,
  });
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Google token error: ${JSON.stringify(j)}`);
  token = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return token.value;
}

async function api(method, path, body) {
  const r = await fetch(API + path, {
    method,
    headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  return { status: r.status, body: text ? JSON.parse(text) : null };
}

const ls = (en, ar) => ({
  defaultValue: { language: 'en-US', value: en },
  translatedValues: [{ language: 'ar', value: ar }],
});

export const classId = () => `${config.google.issuerId}.${config.google.classSuffix}`;
const objectId = (c) => `${config.google.issuerId}.${c.id}`;

function loyaltyClass() {
  const b = config.brand;
  return {
    id: classId(),
    issuerName: b.name,
    localizedIssuerName: ls(b.name, b.name),
    programName: `${b.name} Rewards`,
    localizedProgramName: ls(`${b.name} Rewards`, `مكافآت ${b.name}`),
    programLogo: {
      sourceUri: { uri: `${config.baseUrl}/img/google-logo.png` },
      contentDescription: ls(`${b.name} logo`, `شعار ${b.name}`),
    },
    hexBackgroundColor: b.background,
    multipleDevicesAndHoldersAllowedStatus: 'ONE_USER_ALL_DEVICES',
  };
}

function loyaltyObject(c, settings = getSettings()) {
  const { filled, pending, shown } = stripState(c, settings.stamps_required);
  const modules = [
    {
      id: 'how',
      header: 'How it works',
      body: `Collect ${settings.stamps_required} stamps and get: ${settings.reward_en}.`,
      localizedHeader: ls('How it works', 'طريقة البطاقة'),
      localizedBody: ls(`Collect ${settings.stamps_required} stamps and get: ${settings.reward_en}.`, `اجمع ${settings.stamps_required} أختام واحصل على: ${settings.reward_ar}.`),
    },
    {
      id: 'terms',
      header: 'Terms',
      body: settings.terms_en,
      localizedHeader: ls('Terms', 'الشروط'),
      localizedBody: ls(settings.terms_en, settings.terms_ar),
    },
  ];
  if (c.welcome_pending > 0) {
    modules.unshift({
      id: 'welcome',
      header: 'Welcome stamps',
      body: 'Your welcome stamps activate with your first purchase.',
      localizedHeader: ls('Welcome stamps', 'أختام ترحيبية'),
      localizedBody: ls('Your welcome stamps activate with your first purchase.', 'تُفعَّل أختامك الترحيبية مع أول عملية شراء.'),
    });
  }
  return {
    id: objectId(c),
    classId: classId(),
    state: 'ACTIVE',
    accountId: c.id,
    accountName: c.name,
    loyaltyPoints: {
      label: 'Stamps',
      localizedLabel: ls('Stamps', 'الأختام'),
      balance: { string: `${shown}/${settings.stamps_required}` },
    },
    secondaryLoyaltyPoints: {
      label: 'Rewards ready',
      localizedLabel: ls('Rewards ready', 'مكافآت جاهزة'),
      balance: { int: c.rewards_available },
    },
    barcode: { type: 'QR_CODE', value: c.id, alternateText: c.id },
    heroImage: {
      sourceUri: { uri: `${config.baseUrl}/img/hero/${filled}-${pending}-${settings.stamps_required}.png` },
      contentDescription: ls(`${shown} of ${settings.stamps_required} stamps`, `${shown} من ${settings.stamps_required} أختام`),
    },
    textModulesData: modules,
    hexBackgroundColor: config.brand.background,
  };
}

/** Creates or refreshes the loyalty class (program design). */
export async function ensureClass() {
  if (!googleEnabled()) return;
  const cls = loyaltyClass();
  const existing = await api('GET', `/loyaltyClass/${cls.id}`);
  const r = existing.status === 404 ? await api('POST', '/loyaltyClass', { ...cls, reviewStatus: 'UNDER_REVIEW' }) : await api('PATCH', `/loyaltyClass/${cls.id}`, cls);
  if (r.status >= 300) console.error('[google] class sync failed', r.status, JSON.stringify(r.body));
}

/** "Save to Google Wallet" link. The object is created by Google when the customer saves it. */
export function saveUrl(c) {
  const payload = {
    iss: sa().client_email,
    aud: 'google',
    typ: 'savetowallet',
    iat: Math.floor(Date.now() / 1000),
    origins: [config.baseUrl],
    payload: { loyaltyObjects: [loyaltyObject(c)] },
  };
  return `https://pay.google.com/gp/v/save/${signJwt(payload)}`;
}

/** Pushes the latest balance to the customer's Google Wallet (no-op if not saved yet). */
export async function updateObject(c, { message } = {}) {
  if (!googleEnabled()) return;
  const obj = loyaltyObject(c);
  const r = await api('PATCH', `/loyaltyObject/${obj.id}`, obj);
  if (r.status === 404) return; // customer hasn't saved the card to Google Wallet
  if (r.status >= 300) {
    console.error('[google] object update failed', r.status, JSON.stringify(r.body));
    return;
  }
  if (message) {
    const m = await api('POST', `/loyaltyObject/${obj.id}/addMessage`, {
      message: {
        id: `m${Date.now()}`,
        header: message.en.header,
        body: message.en.body,
        localizedHeader: ls(message.en.header, message.ar.header),
        localizedBody: ls(message.en.body, message.ar.body),
        messageType: 'TEXT_AND_NOTIFY',
      },
    });
    if (m.status >= 300) console.error('[google] message failed', m.status, JSON.stringify(m.body));
  }
}
