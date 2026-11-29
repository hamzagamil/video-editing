import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

fs.mkdirSync(config.dataDir, { recursive: true });

export const db = new DatabaseSync(path.join(config.dataDir, 'loyalty.db'));

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS customers (
  id                TEXT PRIMARY KEY,          -- serial number, encoded in the card QR
  card_token        TEXT NOT NULL UNIQUE,      -- secret part of the customer's card page URL
  apple_auth_token  TEXT NOT NULL,
  name              TEXT NOT NULL,
  phone             TEXT NOT NULL UNIQUE,
  lang              TEXT NOT NULL DEFAULT 'ar',
  stamps            INTEGER NOT NULL DEFAULT 0,
  welcome_pending   INTEGER NOT NULL DEFAULT 0, -- welcome stamps unlocked on first real purchase
  rewards_available INTEGER NOT NULL DEFAULT 0,
  rewards_redeemed  INTEGER NOT NULL DEFAULT 0,
  total_stamps      INTEGER NOT NULL DEFAULT 0,
  last_stamp_at     INTEGER,
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS staff (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  pin_hash   TEXT NOT NULL,
  role       TEXT NOT NULL CHECK (role IN ('staff','manager')),
  active     INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS devices (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash   TEXT NOT NULL UNIQUE,
  pairing_code TEXT NOT NULL,
  label        TEXT NOT NULL DEFAULT '',
  user_agent   TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','revoked')),
  created_at   INTEGER NOT NULL,
  last_seen_at INTEGER
);

CREATE TABLE IF NOT EXISTS events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  type        TEXT NOT NULL,   -- signup, welcome, stamp, reward_earned, redeem, adjust, reverse
  amount      INTEGER NOT NULL DEFAULT 0,
  staff_id    INTEGER REFERENCES staff(id),
  approver_id INTEGER REFERENCES staff(id), -- manager who approved an override
  device_id   INTEGER REFERENCES devices(id),
  actor       TEXT NOT NULL DEFAULT '',     -- 'customer', 'staff', 'admin'
  receipt     TEXT,
  note        TEXT NOT NULL DEFAULT '',
  reversed_by INTEGER REFERENCES events(id),
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS events_customer ON events(customer_id, created_at);
CREATE INDEX IF NOT EXISTS events_created ON events(created_at);
CREATE UNIQUE INDEX IF NOT EXISTS events_receipt_unique ON events(receipt) WHERE receipt IS NOT NULL AND type = 'stamp';

CREATE TABLE IF NOT EXISTS apple_registrations (
  device_library_id TEXT NOT NULL,
  push_token        TEXT NOT NULL,
  serial            TEXT NOT NULL REFERENCES customers(id),
  created_at        INTEGER NOT NULL,
  PRIMARY KEY (device_library_id, serial)
);
`);

export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
