import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Minimal .env loader (no dependency). Real environment variables win.
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
}

const env = process.env;
const resolvePath = (p) => (p ? path.resolve(ROOT, p) : '');

export const config = {
  root: ROOT,
  port: Number(env.PORT || 3000),
  baseUrl: (env.BASE_URL || `http://localhost:${env.PORT || 3000}`).replace(/\/+$/, ''),
  dataDir: resolvePath(env.DATA_DIR || 'data'),
  sessionSecret: env.SESSION_SECRET || '',
  adminPassword: env.ADMIN_PASSWORD || '',
  trustProxy: env.TRUST_PROXY === '1',

  brand: {
    name: env.BRAND_NAME || 'TiraHouse',
    background: env.BRAND_BG || '#3B2418',
    foreground: env.BRAND_FG || '#F5E6D3',
    label: env.BRAND_LABEL || '#D9B48F',
    accent: env.BRAND_ACCENT || '#C8925A',
  },

  apple: {
    passTypeId: env.APPLE_PASS_TYPE_ID || '',
    teamId: env.APPLE_TEAM_ID || '',
    p12Path: resolvePath(env.APPLE_P12_PATH),
    p12Password: env.APPLE_P12_PASSWORD || '',
    certPath: resolvePath(env.APPLE_CERT_PATH),
    keyPath: resolvePath(env.APPLE_KEY_PATH),
    keyPassphrase: env.APPLE_KEY_PASSPHRASE || '',
    wwdrPath: resolvePath(env.APPLE_WWDR_PATH || 'secrets/AppleWWDRCAG4.cer'),
    apnsHost: env.APNS_HOST || 'https://api.push.apple.com',
  },

  google: {
    issuerId: env.GOOGLE_ISSUER_ID || '',
    serviceAccountPath: resolvePath(env.GOOGLE_SERVICE_ACCOUNT_JSON),
    classSuffix: env.GOOGLE_CLASS_SUFFIX || 'tirahouse_loyalty',
  },
};

export function appleEnabled() {
  const a = config.apple;
  return Boolean(a.passTypeId && a.teamId && (a.p12Path || (a.certPath && a.keyPath)));
}

export function googleEnabled() {
  return Boolean(config.google.issuerId && config.google.serviceAccountPath);
}

export function assertProductionSafety() {
  const problems = [];
  if (!config.sessionSecret || config.sessionSecret.length < 32) problems.push('SESSION_SECRET must be at least 32 characters');
  if (!config.adminPassword || config.adminPassword.length < 10) problems.push('ADMIN_PASSWORD must be at least 10 characters');
  return problems;
}
