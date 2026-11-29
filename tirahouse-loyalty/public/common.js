/* Shared helpers for the staff and admin screens. */
(function () {
  const BOOT = window.BOOT;

  // Translation lookup. Templated strings come as {__fn: 'text {0}', one: 'singular'}.
  function t(path, n) {
    const v = path.split('.').reduce((o, k) => (o ? o[k] : undefined), BOOT.t);
    if (v && typeof v === 'object' && v.__fn) return n === 1 && v.one ? v.one : v.__fn.replace('{0}', n);
    return v ?? path;
  }

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  async function api(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
    let data = {};
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      const err = new Error(data.error || 'GENERIC');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  let toastTimer;
  function toast(text, kind = 'ok', ms = 2600) {
    document.querySelectorAll('.toast').forEach((n) => n.remove());
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = text;
    document.body.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), ms);
  }

  // Minimal modal: returns a promise resolved with the form values, or null on cancel.
  function modal(html, { onMount } = {}) {
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.className = 'overlay';
      wrap.innerHTML = `<form class="modal">${html}</form>`;
      const form = wrap.firstChild;
      const close = (v) => { wrap.remove(); resolve(v); };
      form.addEventListener('submit', (e) => { e.preventDefault(); close(Object.fromEntries(new FormData(form))); });
      wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-cancel]')) close(null); });
      document.body.appendChild(wrap);
      onMount?.(form);
      form.querySelector('input:not([type=hidden])')?.focus();
    });
  }

  const fmtTime = (ms) =>
    ms ? new Date(ms).toLocaleString(BOOT.lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
  const fmtDate = (ms) => (ms ? new Date(ms).toLocaleDateString(BOOT.lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium' }) : '—');

  function langLink() {
    const other = BOOT.lang === 'ar' ? 'en' : 'ar';
    return `<a class="lang-switch" href="?lang=${other}">${esc(t('switchLang'))}</a>`;
  }

  function stampGrid(c) {
    const total = c.stampsRequired || c.strip.total;
    let out = '<div class="stamp-grid">';
    for (let i = 0; i < total; i++) {
      const cls = i < c.strip.filled ? 'on' : i < c.strip.filled + c.strip.pending ? 'pend' : '';
      out += `<span class="s ${cls}"></span>`;
    }
    return out + '</div>';
  }

  window.UI = { BOOT, t, esc, api, toast, modal, fmtTime, fmtDate, langLink, stampGrid };
})();
