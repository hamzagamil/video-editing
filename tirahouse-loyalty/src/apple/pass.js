import crypto from 'node:crypto';
import forge from 'node-forge';
import { zipSync } from 'fflate';
import { config } from '../config.js';
import { getSettings, stripState } from '../loyalty.js';
import { iconPng, logoPng, stripPng } from '../images.js';
import { loadAppleCredentials } from './certs.js';

const hexToRgb = (hex) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

// Localized labels. Wallet picks the language of the customer's iPhone.
function strings(lang, settings) {
  const name = config.brand.name;
  const ar = {
    DESCRIPTION: `بطاقة ولاء ${name}`,
    STAMPS: 'الأختام',
    MEMBER: 'العضو',
    REWARDS: 'مكافآت جاهزة',
    STAMPS_CHANGED: 'رصيدك الآن %@ ختم',
    REWARDS_CHANGED: '🎁 لديك %@ مكافأة جاهزة!',
    HOW: 'طريقة البطاقة',
    HOW_BODY: `اجمع ${settings.stamps_required} أختام واحصل على: ${settings.reward_ar}. اعرض الكود للكاشير مع كل طلب.`,
    WELCOME: 'أختام ترحيبية',
    WELCOME_BODY: 'تُفعَّل أختامك الترحيبية مع أول عملية شراء.',
    TOTAL: 'إجمالي الأختام',
    REDEEMED: 'المكافآت المستلمة',
    SINCE: 'عضو منذ',
    TERMS: 'الشروط',
    TERMS_BODY: settings.terms_ar,
    CARD_NO: 'رقم البطاقة',
  };
  const en = {
    DESCRIPTION: `${name} loyalty card`,
    STAMPS: 'STAMPS',
    MEMBER: 'MEMBER',
    REWARDS: 'REWARDS READY',
    STAMPS_CHANGED: 'You now have %@ stamps',
    REWARDS_CHANGED: '🎁 You have %@ reward(s) ready!',
    HOW: 'How it works',
    HOW_BODY: `Collect ${settings.stamps_required} stamps and get: ${settings.reward_en}. Show this code at the counter with every order.`,
    WELCOME: 'Welcome stamps',
    WELCOME_BODY: 'Your welcome stamps activate with your first purchase.',
    TOTAL: 'Total stamps',
    REDEEMED: 'Rewards redeemed',
    SINCE: 'Member since',
    TERMS: 'Terms',
    TERMS_BODY: settings.terms_en,
    CARD_NO: 'Card number',
  };
  return lang === 'ar' ? ar : en;
}

// .strings files: UTF-16LE with BOM is the format Wallet parses most reliably.
function toStringsFile(map) {
  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
  const text = Object.entries(map).map(([k, v]) => `"${esc(k)}" = "${esc(v)}";`).join('\n') + '\n';
  return Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')]);
}

export function passJson(customer, settings = getSettings()) {
  const b = config.brand;
  const { shown } = stripState(customer, settings.stamps_required);
  const back = [
    { key: 'how', label: 'HOW', value: 'HOW_BODY' },
    { key: 'card', label: 'CARD_NO', value: customer.id },
    { key: 'total', label: 'TOTAL', value: customer.total_stamps },
    { key: 'redeemed', label: 'REDEEMED', value: customer.rewards_redeemed },
    { key: 'since', label: 'SINCE', value: new Date(customer.created_at).toISOString(), dateStyle: 'PKDateStyleMedium', timeStyle: 'PKDateStyleNone' },
    { key: 'terms', label: 'TERMS', value: 'TERMS_BODY' },
  ];
  if (customer.welcome_pending > 0) back.splice(1, 0, { key: 'welcome', label: 'WELCOME', value: 'WELCOME_BODY' });

  const pass = {
    formatVersion: 1,
    passTypeIdentifier: config.apple.passTypeId,
    teamIdentifier: config.apple.teamId,
    serialNumber: customer.id,
    organizationName: b.name,
    description: 'DESCRIPTION',
    logoText: b.name,
    foregroundColor: hexToRgb(b.foreground),
    backgroundColor: hexToRgb(b.background),
    labelColor: hexToRgb(b.label),
    sharingProhibited: true,
    barcodes: [{ format: 'PKBarcodeFormatQR', message: customer.id, messageEncoding: 'iso-8859-1', altText: customer.id }],
    storeCard: {
      headerFields: [{ key: 'stamps', label: 'STAMPS', value: `${shown}/${settings.stamps_required}`, changeMessage: 'STAMPS_CHANGED', textAlignment: 'PKTextAlignmentRight' }],
      secondaryFields: [{ key: 'member', label: 'MEMBER', value: customer.name }],
      auxiliaryFields: [],
      backFields: back,
    },
  };
  if (customer.rewards_available > 0) {
    pass.storeCard.secondaryFields.push({ key: 'rewards', label: 'REWARDS', value: customer.rewards_available, changeMessage: 'REWARDS_CHANGED', textAlignment: 'PKTextAlignmentRight' });
  }
  if (config.baseUrl.startsWith('https://')) {
    pass.webServiceURL = `${config.baseUrl}/apple`;
    pass.authenticationToken = customer.apple_auth_token;
  }
  return pass;
}

function signManifest(manifestBuf) {
  const { cert, key, wwdr } = loadAppleCredentials();
  const p7 = forge.pkcs7.createSignedData();
  p7.content = forge.util.createBuffer(manifestBuf.toString('binary'));
  p7.addCertificate(cert);
  p7.addCertificate(wwdr);
  p7.addSigner({
    key,
    certificate: cert,
    digestAlgorithm: forge.pki.oids.sha256,
    authenticatedAttributes: [
      { type: forge.pki.oids.contentType, value: forge.pki.oids.data },
      { type: forge.pki.oids.messageDigest },
      { type: forge.pki.oids.signingTime, value: new Date() },
    ],
  });
  p7.sign({ detached: true });
  return Buffer.from(forge.asn1.toDer(p7.toAsn1()).getBytes(), 'binary');
}

/** Builds and signs a .pkpass for the customer. */
export function buildPkpass(customer) {
  const settings = getSettings();
  const st = stripState(customer, settings.stamps_required);
  const files = {
    'pass.json': Buffer.from(JSON.stringify(passJson(customer, settings))),
    'icon.png': iconPng(1),
    'icon@2x.png': iconPng(2),
    'icon@3x.png': iconPng(3),
    'logo.png': logoPng(1),
    'logo@2x.png': logoPng(2),
    'logo@3x.png': logoPng(3),
    'strip.png': stripPng({ ...st, scale: 1 }),
    'strip@2x.png': stripPng({ ...st, scale: 2 }),
    'strip@3x.png': stripPng({ ...st, scale: 3 }),
    'ar.lproj/pass.strings': toStringsFile(strings('ar', settings)),
    'en.lproj/pass.strings': toStringsFile(strings('en', settings)),
  };
  const manifest = {};
  for (const [name, buf] of Object.entries(files)) manifest[name] = crypto.createHash('sha1').update(buf).digest('hex');
  const manifestBuf = Buffer.from(JSON.stringify(manifest));

  const zipInput = {};
  for (const [name, buf] of Object.entries(files)) zipInput[name] = new Uint8Array(buf);
  zipInput['manifest.json'] = new Uint8Array(manifestBuf);
  zipInput['signature'] = new Uint8Array(signManifest(manifestBuf));
  return Buffer.from(zipSync(zipInput, { level: 6 }));
}

