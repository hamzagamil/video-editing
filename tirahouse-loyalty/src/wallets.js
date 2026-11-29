import { appleEnabled, googleEnabled } from './config.js';
import { db } from './db.js';
import { getSettings } from './loyalty.js';
import { pushPassUpdate } from './apple/push.js';
import { ensureClass, updateObject } from './google/wallet.js';

/** Fire-and-forget: refresh the customer's card in Apple Wallet and Google Wallet. */
export function notifyWallets(customer, { rewardEarned = false } = {}) {
  if (!customer) return;
  const settings = getSettings();
  if (appleEnabled()) pushPassUpdate(customer.id).catch((e) => console.error('[apple] push error', e.message));
  if (googleEnabled()) {
    const message = rewardEarned
      ? {
          en: { header: 'Your reward is ready 🎁', body: `Show your card at the counter to get: ${settings.reward_en}` },
          ar: { header: 'مكافأتك جاهزة 🎁', body: `اعرض بطاقتك للكاشير واحصل على: ${settings.reward_ar}` },
        }
      : null;
    updateObject(customer, { message }).catch((e) => console.error('[google] update error', e.message));
  }
}

/** After a program change (e.g. stamps required), refresh every card in the background. */
export async function refreshAllCards() {
  if (googleEnabled()) await ensureClass().catch((e) => console.error('[google] class error', e.message));
  const rows = db.prepare('SELECT * FROM customers').all();
  const t = Date.now();
  db.prepare('UPDATE customers SET updated_at = ?').run(t);
  for (const c of rows) {
    c.updated_at = t;
    if (appleEnabled()) await pushPassUpdate(c.id).catch(() => {});
    if (googleEnabled()) await updateObject(c).catch(() => {});
  }
}
