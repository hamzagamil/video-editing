// Builds a .pkpass with a throwaway certificate chain and verifies its structure and PKCS#7 signature.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { unzipSync } from 'fflate';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pkpass-test-'));
const sh = (...args) => execFileSync('openssl', args, { cwd: dir, stdio: 'pipe' });

// Fake "WWDR" CA + a Pass Type ID-like leaf certificate, bundled as .p12.
sh('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'ca.key', '-out', 'ca.pem', '-days', '2', '-subj', '/CN=Test WWDR');
sh('req', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'pass.key', '-out', 'pass.csr', '-subj', '/UID=pass.com.tirahouse.test/CN=Pass Type ID: pass.com.tirahouse.test/OU=TEAMID1234');
sh('x509', '-req', '-in', 'pass.csr', '-CA', 'ca.pem', '-CAkey', 'ca.key', '-CAcreateserial', '-out', 'pass.pem', '-days', '2');
sh('pkcs12', '-export', '-inkey', 'pass.key', '-in', 'pass.pem', '-out', 'pass.p12', '-passout', 'pass:secret', '-keypbe', 'PBE-SHA1-3DES', '-certpbe', 'PBE-SHA1-3DES', '-macalg', 'sha1');

Object.assign(process.env, {
  DATA_DIR: path.join(dir, 'data'),
  BASE_URL: 'https://loyalty.example.com',
  APPLE_PASS_TYPE_ID: 'pass.com.tirahouse.test',
  APPLE_TEAM_ID: 'TEAMID1234',
  APPLE_P12_PATH: path.join(dir, 'pass.p12'),
  APPLE_P12_PASSWORD: 'secret',
  APPLE_WWDR_PATH: path.join(dir, 'ca.pem'),
});

test('pkpass is complete, localized and validly signed', async () => {
  const { createCustomer, addStamps } = await import('../src/loyalty.js');
  const { buildPkpass } = await import('../src/apple/pass.js');
  const { db } = await import('../src/db.js');
  db.prepare("INSERT INTO staff (name, pin_hash, role, created_at) VALUES ('t', 'x', 'staff', 0)").run();

  const c = createCustomer({ name: 'Omar', phone: '+201001234567', lang: 'en' });
  const { customer } = addStamps({ customerId: c.id, count: 2, staffId: 1 });
  const files = unzipSync(new Uint8Array(buildPkpass(customer)));

  for (const f of ['pass.json', 'manifest.json', 'signature', 'icon.png', 'icon@2x.png', 'logo.png', 'strip@2x.png', 'ar.lproj/pass.strings', 'en.lproj/pass.strings']) {
    assert.ok(files[f], `missing ${f}`);
  }

  const pass = JSON.parse(Buffer.from(files['pass.json']).toString());
  assert.equal(pass.passTypeIdentifier, 'pass.com.tirahouse.test');
  assert.equal(pass.serialNumber, c.id);
  assert.equal(pass.storeCard.headerFields[0].value, '3/10'); // 1 welcome + 2
  assert.equal(pass.barcodes[0].message, c.id);
  assert.equal(pass.webServiceURL, 'https://loyalty.example.com/apple');
  assert.ok(pass.authenticationToken.length >= 16);

  // Manifest hashes match every file.
  const manifest = JSON.parse(Buffer.from(files['manifest.json']).toString());
  for (const [name, hash] of Object.entries(manifest)) {
    assert.equal(crypto.createHash('sha1').update(files[name]).digest('hex'), hash, name);
  }
  assert.equal(Object.keys(manifest).length, Object.keys(files).length - 2);

  // Arabic strings are UTF-16LE with BOM.
  const ar = Buffer.from(files['ar.lproj/pass.strings']);
  assert.deepEqual([...ar.subarray(0, 2)], [0xff, 0xfe]);
  assert.match(ar.subarray(2).toString('utf16le'), /"STAMPS" = "الأختام";/);

  // Detached PKCS#7 signature over manifest.json, chained to the (fake) WWDR CA.
  fs.writeFileSync(path.join(dir, 'manifest.json'), files['manifest.json']);
  fs.writeFileSync(path.join(dir, 'signature'), files['signature']);
  const out = execFileSync('openssl', ['smime', '-verify', '-binary', '-inform', 'DER', '-in', 'signature', '-content', 'manifest.json', '-CAfile', 'ca.pem', '-purpose', 'any', '-out', '/dev/null'], { cwd: dir, stdio: 'pipe' });
  assert.ok(out !== undefined);
  const certs = execFileSync('openssl', ['pkcs7', '-inform', 'DER', '-in', 'signature', '-print_certs'], { cwd: dir }).toString();
  assert.match(certs, /Test WWDR/);
  assert.match(certs, /pass\.com\.tirahouse\.test/);
});
