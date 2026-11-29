import fs from 'node:fs';
import forge from 'node-forge';
import { config } from '../config.js';

let cached = null;

function readCert(file) {
  const raw = fs.readFileSync(file);
  const text = raw.toString('latin1');
  if (text.includes('-----BEGIN CERTIFICATE-----')) return forge.pki.certificateFromPem(text);
  return forge.pki.certificateFromAsn1(forge.asn1.fromDer(forge.util.createBuffer(text)));
}

/**
 * Loads the Pass Type ID certificate + private key (from a .p12 exported from Keychain,
 * or from PEM files) and Apple's WWDR intermediate certificate.
 */
export function loadAppleCredentials() {
  if (cached) return cached;
  const a = config.apple;
  let cert;
  let key;

  if (a.p12Path) {
    const der = fs.readFileSync(a.p12Path).toString('binary');
    const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(der), false, a.p12Password);
    const certBags = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] || [];
    const keyBags = [
      ...(p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag] || []),
      ...(p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] || []),
    ];
    // Prefer the certificate whose UID is the pass type id (the .p12 may also contain intermediates).
    cert = (certBags.find((b) => b.cert?.subject.getField('UID')?.value === a.passTypeId) || certBags[0])?.cert;
    key = keyBags[0]?.key;
  } else {
    cert = readCert(a.certPath);
    const keyPem = fs.readFileSync(a.keyPath, 'utf8');
    key = a.keyPassphrase ? forge.pki.decryptRsaPrivateKey(keyPem, a.keyPassphrase) : forge.pki.privateKeyFromPem(keyPem);
  }
  if (!cert || !key) throw new Error('Apple: could not read certificate/private key');
  if (!fs.existsSync(a.wwdrPath)) throw new Error(`Apple: WWDR certificate not found at ${a.wwdrPath}`);
  const wwdr = readCert(a.wwdrPath);

  const uid = cert.subject.getField('UID')?.value;
  if (uid && uid !== a.passTypeId) {
    console.warn(`[apple] certificate UID ${uid} does not match APPLE_PASS_TYPE_ID ${a.passTypeId}`);
  }

  cached = {
    cert,
    key,
    wwdr,
    certPem: forge.pki.certificateToPem(cert),
    keyPem: forge.pki.privateKeyToPem(key),
    expiresAt: cert.validity.notAfter,
  };
  return cached;
}
