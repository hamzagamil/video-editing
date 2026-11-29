import QRCode from 'qrcode';
import { config } from './config.js';
import { dict, serializeStrings } from './i18n.js';
import { brandMarkSvg } from './images.js';
import { stripState } from './loyalty.js';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function layout({ lang, title, body, scripts = '', bodyClass = '' }) {
  const t = dict[lang];
  const b = config.brand;
  return `<!doctype html>
<html lang="${lang}" dir="${t.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="${esc(b.background)}">
<title>${esc(title)}</title>
<link rel="icon" href="/img/icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/static/style.css">
<style>:root{--brand:${esc(b.background)};--brand-fg:${esc(b.foreground)};--brand-label:${esc(b.label)};--accent:${esc(b.accent)}}</style>
</head>
<body class="${bodyClass}">
${body}
${scripts}
</body>
</html>`;
}

function langSwitch(lang, path) {
  const other = lang === 'ar' ? 'en' : 'ar';
  const sep = path.includes('?') ? '&' : '?';
  return `<a class="lang-switch" href="${esc(path)}${sep}lang=${other}">${dict[lang].switchLang}</a>`;
}

function brandHeader(lang, path) {
  return `<header class="topbar">
    <div class="brand"><span class="mark">${brandMarkSvg()}</span><span>${esc(config.brand.name)}</span></div>
    ${langSwitch(lang, path)}
  </header>`;
}

export function signupPage({ lang, settings, error, values = {} }) {
  const t = dict[lang];
  const reward = lang === 'ar' ? settings.reward_ar : settings.reward_en;
  const welcome = settings.welcome_stamps > 0
    ? `<div class="welcome-chip">${esc(t.joinWelcome(settings.welcome_stamps))}${settings.welcome_on_first_purchase ? `<small>${esc(t.joinWelcomeNote)}</small>` : ''}</div>`
    : '';
  const dots = Array.from({ length: settings.stamps_required }, (_, i) =>
    `<span class="dot ${i < settings.welcome_stamps ? 'on' : ''} ${i === settings.stamps_required - 1 ? 'gift' : ''}"></span>`).join('');
  const body = `
  <main class="page narrow">
    ${brandHeader(lang, '/')}
    <section class="hero">
      <div class="dots" aria-hidden="true">${dots}</div>
      <h1>${esc(t.joinTitle)}</h1>
      <p class="lead">${esc(t.joinLead(settings.stamps_required, reward))}</p>
      ${welcome}
    </section>
    ${!settings.signups_open ? `<p class="alert">${esc(t.errors.SIGNUPS_CLOSED)}</p>` : `
    <form class="card form" method="post" action="/join">
      <input type="hidden" name="lang" value="${lang}">
      ${error ? `<p class="alert">${esc(t.errors[error] || t.errors.GENERIC)}</p>` : ''}
      <label>${esc(t.name)}<input name="name" required minlength="2" maxlength="60" autocomplete="name" value="${esc(values.name)}"></label>
      <label>${esc(t.phone)}<input name="phone" required inputmode="tel" autocomplete="tel" dir="ltr" value="${esc(values.phone)}"><small>${esc(t.phoneHint)}</small></label>
      <div class="hp" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"></div>
      <button class="btn primary big" type="submit">${esc(t.joinBtn)}</button>
    </form>`}
  </main>`;
  return layout({ lang, title: t.joinTitle, body });
}

export async function cardPage({ lang, customer, settings, appleOn, googleOn }) {
  const t = dict[lang];
  const { filled, pending, shown } = stripState(customer, settings.stamps_required);
  const qr = await QRCode.toString(customer.id, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } });
  const reward = lang === 'ar' ? settings.reward_ar : settings.reward_en;
  const terms = lang === 'ar' ? settings.terms_ar : settings.terms_en;
  const path = `/card/${customer.card_token}`;
  const body = `
  <main class="page narrow">
    ${brandHeader(lang, path)}
    <h1 class="h2">${esc(t.yourCard)}</h1>
    <div class="pass">
      <div class="pass-top">
        <div class="brand"><span class="mark">${brandMarkSvg()}</span><span>${esc(config.brand.name)}</span></div>
        <div class="pass-field end"><span>${esc(t.stamps)}</span><b dir="ltr">${shown}/${settings.stamps_required}</b></div>
      </div>
      <img class="pass-strip" alt="${shown}/${settings.stamps_required}" src="/img/strip/${filled}-${pending}-${settings.stamps_required}.png">
      <div class="pass-row">
        <div class="pass-field"><span>${esc(t.member)}</span><b>${esc(customer.name)}</b></div>
        ${customer.rewards_available > 0 ? `<div class="pass-field end"><span>${esc(t.rewardsReady)}</span><b>🎁 ${customer.rewards_available}</b></div>` : ''}
      </div>
      <div class="pass-qr">${qr}<div class="mono">${esc(customer.id)}</div></div>
    </div>
    ${customer.welcome_pending > 0 ? `<p class="note">🎁 ${esc(t.pendingNote(customer.welcome_pending))}</p>` : ''}
    <div class="wallet-buttons">
      ${appleOn ? `<a class="wallet-btn apple" href="${path}/apple.pkpass">${appleLogo()}<span>${esc(t.addApple)}</span></a>` : ''}
      ${googleOn ? `<a class="wallet-btn google" href="${path}/google">${googleLogo()}<span>${esc(t.addGoogle)}</span></a>` : ''}
      ${!appleOn && !googleOn ? `<p class="note">${esc(t.walletSoon)}</p>` : ''}
    </div>
    <p class="muted center">${esc(t.showCode)}<br>${esc(t.bookmark)}</p>
    <details class="card info"><summary>${esc(t.howItWorks)}</summary><p>${esc(t.joinLead(settings.stamps_required, reward))}</p></details>
    <details class="card info"><summary>${esc(t.terms)}</summary><p>${esc(terms)}</p></details>
  </main>`;
  return layout({ lang, title: `${config.brand.name} — ${t.yourCard}`, body });
}

export async function posterPage({ lang, settings }) {
  const t = dict[lang];
  const url = `${config.baseUrl}/?lang=${lang}`;
  const qr = await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  const reward = lang === 'ar' ? settings.reward_ar : settings.reward_en;
  const body = `
  <main class="poster">
    <div class="poster-mark">${brandMarkSvg()}</div>
    <div class="poster-name">${esc(config.brand.name)}</div>
    <h1>${esc(t.posterTitle)}</h1>
    <p class="lead">${esc(t.posterLead(settings.stamps_required, reward))}</p>
    ${settings.welcome_stamps > 0 ? `<p class="welcome-chip">${esc(t.joinWelcome(settings.welcome_stamps))}</p>` : ''}
    <div class="poster-qr">${qr}</div>
    <p class="muted">${esc(t.posterWallet)}</p>
    <p class="mono small">${esc(url.replace(/^https?:\/\//, ''))}</p>
  </main>`;
  return layout({ lang, title: t.posterTitle, body, bodyClass: 'poster-body' });
}

export function messagePage({ lang, title, message }) {
  return layout({ lang, title, body: `<main class="page narrow">${brandHeader(lang, '/')}<div class="card"><h1 class="h2">${esc(title)}</h1><p>${esc(message)}</p></div></main>` });
}

// Shell for the staff and admin single-page apps.
export function appShell({ lang, app, title, boot = {} }) {
  const data = JSON.stringify({ lang, t: serializeStrings(lang), brand: config.brand.name, ...boot }).replace(/</g, '\\u003c');
  return layout({
    lang,
    title,
    bodyClass: `app ${app}`,
    body: `<div id="app" class="page"></div>`,
    scripts: `<script>window.BOOT=${data}</script>${app === 'staff' ? '<script src="/static/vendor/jsQR.js"></script>' : ''}<script src="/static/common.js"></script><script src="/static/${app}.js"></script>`,
  });
}

const appleLogo = () =>
  `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.5-1-2.5-3.9zM14 5.5c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.6 2.8-1.4z"/></svg>`;
const googleLogo = () =>
  `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9c-.3 1.4-1 2.5-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.4-1 7.2-2.7l-3.5-2.7c-1 .7-2.2 1-3.7 1-2.9 0-5.3-1.9-6.2-4.5H2.2v2.8C4 20.5 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.8 14.1c-.2-.7-.4-1.4-.4-2.1s.1-1.4.4-2.1V7.1H2.2C1.4 8.6 1 10.3 1 12s.4 3.4 1.2 4.9l3.6-2.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.1-3.1C17.4 2.1 15 1 12 1 7.7 1 4 3.5 2.2 7.1l3.6 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>`;
