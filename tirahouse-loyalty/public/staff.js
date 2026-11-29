/* Counter screen: device approval → PIN → scan → stamp / redeem. */
(function () {
  const { t, esc, api, toast, modal, langLink, stampGrid, BOOT } = window.UI;
  const root = document.getElementById('app');
  let state = null;
  let stream = null;
  let scanning = false;
  let pollTimer = null;

  const head = (right = '') => `
    <div class="app-head">
      <div class="brand"><span class="mark"><svg viewBox="0 0 100 100"><path d="M18 34 L82 34 L82 80 Q82 84 78 84 L22 84 Q18 84 18 80 Z" fill="#C8925A"/><rect x="18" y="58" width="64" height="12" fill="#8A5634"/><rect x="18" y="47" width="64" height="11" fill="#F7ECDD"/><path d="M18 34 Q18 28 24 28 L76 28 Q82 28 82 34 L82 47 L18 47 Z" fill="#5B341F"/></svg></span><span>${esc(BOOT.brand)} · ${esc(t('staffTitle'))}</span></div>
      <div class="right">${right}${langLink()}</div>
    </div>`;

  async function refresh() {
    clearTimeout(pollTimer);
    stopCamera();
    try {
      state = await api('GET', '/api/staff/status');
    } catch {
      root.innerHTML = head() + `<p class="alert">${esc(t('errors.GENERIC'))}</p>`;
      return;
    }
    if (state.state === 'unregistered') return renderRegister();
    if (state.state === 'pending') return renderPending(state.pairingCode);
    if (state.state === 'revoked') return (root.innerHTML = head() + `<div class="card center"><p class="alert">${esc(t('deviceRevoked'))}</p></div>`);
    if (state.state === 'locked') return renderPin();
    renderScan();
  }

  function renderRegister() {
    root.innerHTML = head() + `
      <div class="card center narrow" style="margin:24px auto">
        <p>${esc(t('deviceIntro'))}</p>
        <button class="btn primary big" id="reg">${esc(t('registerDevice'))}</button>
      </div>`;
    root.querySelector('#reg').onclick = async () => {
      const r = await api('POST', '/api/staff/register-device');
      renderPending(r.pairingCode);
    };
  }

  function renderPending(code) {
    root.innerHTML = head() + `
      <div class="card center narrow" style="margin:24px auto">
        <p class="muted">${esc(t('pairingCode'))}</p>
        <div class="pairing mono">${esc(code)}</div>
        <p>${esc(t('waitingApproval'))}</p>
      </div>`;
    pollTimer = setTimeout(refresh, 4000);
  }

  function renderPin() {
    let pin = '';
    root.innerHTML = head() + `
      <div class="pinpad card" style="margin:24px auto">
        <h1 class="h2">${esc(t('enterPin'))}</h1>
        <div class="pin-dots" id="dots"></div>
        <p class="alert" id="err" hidden></p>
        <div class="keys">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-k="${n}">${n}</button>`).join('')}
          <button data-k="del" aria-label="delete">⌫</button><button data-k="0">0</button><button data-k="ok" style="background:var(--brand);color:var(--brand-fg)">✓</button>
        </div>
      </div>`;
    const dots = root.querySelector('#dots');
    const err = root.querySelector('#err');
    const draw = () => (dots.innerHTML = Array.from({ length: Math.max(4, pin.length) }, (_, i) => `<span class="${i < pin.length ? 'on' : ''}"></span>`).join(''));
    draw();
    const submit = async () => {
      if (pin.length < 4) return;
      try {
        await api('POST', '/api/staff/login', { pin });
        refresh();
      } catch (e) {
        err.hidden = false;
        err.textContent = e.message === 'LOCKED' ? t('locked') : t('wrongPin');
        pin = '';
        draw();
      }
    };
    const press = (k) => {
      if (k === 'del') pin = pin.slice(0, -1);
      else if (k === 'ok') return submit();
      else if (pin.length < 8) pin += k;
      draw();
    };
    root.querySelectorAll('.keys button').forEach((b) => (b.onclick = () => press(b.dataset.k)));
    document.onkeydown = (e) => {
      if (!root.querySelector('.pinpad')) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('del');
      else if (e.key === 'Enter') press('ok');
    };
  }

  const logoutBtn = () => `<span class="who">${esc(state.staff.name)}</span><button class="linkish" id="logout">${esc(t('logout'))}</button>`;
  function bindLogout() {
    root.querySelector('#logout').onclick = async () => {
      await api('POST', '/api/staff/logout');
      refresh();
    };
  }

  // ------------------------------------------------------------ scanning

  function renderScan() {
    root.innerHTML = head(logoutBtn()) + `
      <div class="narrow" style="margin:0 auto">
        <h1 class="h2">${esc(t('scanTitle'))}</h1>
        <div class="scanner" id="scanner">
          <video id="video" playsinline muted></video>
          <div class="frame"></div>
          <div class="msg" id="camMsg" hidden></div>
        </div>
        <form class="search-row" id="searchForm">
          <input id="q" placeholder="${esc(t('searchPhone'))}" autocomplete="off">
          <button class="btn primary">${esc(t('search'))}</button>
        </form>
        <div class="results" id="results"></div>
      </div>`;
    bindLogout();
    root.querySelector('#searchForm').onsubmit = async (e) => {
      e.preventDefault();
      const q = root.querySelector('#q').value.trim();
      const box = root.querySelector('#results');
      if (/^[A-Z2-9]{10}$/i.test(q)) return openCustomer(q.toUpperCase());
      const r = await api('GET', `/api/staff/search?q=${encodeURIComponent(q)}`);
      box.innerHTML = r.results.length
        ? r.results.map((c) => `<button class="result" data-id="${esc(c.id)}"><span><b>${esc(c.name)}</b><br><span class="muted small" dir="ltr">${esc(c.phone)}</span></span><span dir="ltr"><b>${c.strip.shown}/${c.stampsRequired}</b>${c.rewardsAvailable ? ' 🎁' : ''}</span></button>`).join('')
        : `<p class="muted center">${esc(t('noResults'))}</p>`;
      box.querySelectorAll('.result').forEach((b) => (b.onclick = () => openCustomer(b.dataset.id)));
    };
    startCamera();
  }

  async function startCamera() {
    const video = root.querySelector('#video');
    const msg = root.querySelector('#camMsg');
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
      video.srcObject = stream;
      await video.play();
    } catch {
      msg.hidden = false;
      msg.innerHTML = `${esc(t('cameraError'))}<br><br><button class="btn" id="retryCam">${esc(t('startCamera'))}</button>`;
      msg.querySelector('#retryCam').onclick = () => { msg.hidden = true; startCamera(); };
      return;
    }
    scanning = true;
    const detector = 'BarcodeDetector' in window ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const tick = async () => {
      if (!scanning || !video.videoWidth) return scanning && requestAnimationFrame(tick);
      let value = null;
      try {
        if (detector) {
          const codes = await detector.detect(video);
          value = codes[0]?.rawValue || null;
        } else {
          const w = 640;
          const h = Math.round((video.videoHeight / video.videoWidth) * w);
          canvas.width = w;
          canvas.height = h;
          ctx.drawImage(video, 0, 0, w, h);
          const img = ctx.getImageData(0, 0, w, h);
          value = window.jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' })?.data || null;
        }
      } catch {}
      if (value && /^[A-Z2-9]{10}$/.test(value.trim())) {
        if (navigator.vibrate) navigator.vibrate(60);
        return openCustomer(value.trim());
      }
      setTimeout(() => requestAnimationFrame(tick), detector ? 120 : 60);
    };
    requestAnimationFrame(tick);
  }

  function stopCamera() {
    scanning = false;
    if (stream) stream.getTracks().forEach((tr) => tr.stop());
    stream = null;
  }

  // ------------------------------------------------------------ customer

  async function openCustomer(id) {
    stopCamera();
    try {
      const r = await api('GET', `/api/staff/customer/${encodeURIComponent(id)}`);
      renderCustomer(r.customer);
    } catch (e) {
      if (e.status === 401) return refresh();
      toast(t(`errors.${e.message}`) || t('errors.GENERIC'), 'err');
      renderScan();
    }
  }

  function renderCustomer(c) {
    let count = 1;
    const s = state.settings;
    root.innerHTML = head(logoutBtn()) + `
      <div class="narrow stack" style="margin:0 auto">
        <div class="card">
          <div class="cust-head">
            <div><div class="cust-name">${esc(c.name)}</div><div class="muted small" dir="ltr">${esc(c.phone)} · <span class="mono">${esc(c.id)}</span></div></div>
            <div class="center"><div class="big-count" dir="ltr">${c.strip.shown}/${c.stampsRequired}</div><div class="muted small">${esc(t('stamps'))}</div></div>
          </div>
          ${stampGrid(c)}
          ${c.welcomePending ? `<p class="note">🎁 +${c.welcomePending} ${esc(t('welcomePending'))}</p>` : ''}
          ${c.rewardsAvailable ? `<div class="reward-banner"><span>🎁 ${esc(t('rewardsReady'))}: ${c.rewardsAvailable}</span><button class="btn accent" id="redeem">${esc(t('redeem'))}</button></div>` : ''}
        </div>
        <div class="card stack">
          <div class="row"><span>${esc(t('items'))}</span><span class="spacer"></span>
            <div class="stepper"><button class="btn" id="minus">−</button><output id="count">1</output><button class="btn" id="plus">+</button></div>
          </div>
          <label>${esc(s.requireReceipt ? t('receipt') : t('receiptOptional'))}<input id="receipt" inputmode="text" autocomplete="off" dir="ltr" ${s.requireReceipt ? 'required' : ''}></label>
          <button class="btn primary big" id="stamp">${esc(t('addStamps', 1))}</button>
        </div>
        <div class="row">
          <button class="btn" id="back">← ${esc(t('back'))}</button><span class="spacer"></span>
          <button class="btn" id="link">${esc(t('cardLink'))}</button>
        </div>
      </div>`;
    bindLogout();
    const out = root.querySelector('#count');
    const btn = root.querySelector('#stamp');
    const setCount = (n) => {
      count = Math.max(1, Math.min(30, n));
      out.textContent = count;
      btn.textContent = t('addStamps', count);
    };
    root.querySelector('#minus').onclick = () => setCount(count - 1);
    root.querySelector('#plus').onclick = () => setCount(count + 1);
    root.querySelector('#back').onclick = renderScan;
    root.querySelector('#link').onclick = () => showLink(c.id);
    btn.onclick = () => doStamp(c, count, root.querySelector('#receipt').value.trim());
    const redeem = root.querySelector('#redeem');
    if (redeem) redeem.onclick = () => doRedeem(c);
  }

  async function doStamp(c, count, receipt, managerPin) {
    const btn = root.querySelector('#stamp');
    if (btn) btn.disabled = true;
    try {
      const r = await api('POST', `/api/staff/customer/${c.id}/stamp`, { count, receipt, managerPin });
      if (r.earned > 0) toast(t('earned'), 'gift', 4000);
      else toast(t('stamped', count), 'ok');
      renderCustomer(r.customer);
    } catch (e) {
      if (btn) btn.disabled = false;
      if (e.status === 401) return refresh();
      if (e.message === 'NEEDS_OVERRIDE' || e.message === 'BAD_MANAGER_PIN') {
        if (e.message === 'BAD_MANAGER_PIN') toast(t('errors.BAD_MANAGER_PIN'), 'err');
        const d = e.data;
        const reasons = d.reasons || [];
        const text = [
          reasons.includes('cooldown') ? t('reasonCooldown', d.waitMinutes) : '',
          reasons.includes('max') ? t('reasonMax', d.max) : '',
        ].filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join('');
        const v = await modal(`
          <h3>${esc(t('overrideTitle'))}</h3>${text}
          <label>${esc(t('managerPin'))}<input name="pin" type="password" inputmode="numeric" pattern="\\d{4,8}" required autocomplete="off"></label>
          <div class="row" style="margin-top:14px"><button type="button" class="btn" data-cancel>${esc(t('cancel'))}</button><span class="spacer"></span><button class="btn primary">${esc(t('approve'))}</button></div>`);
        if (v) doStamp(c, count, receipt, v.pin);
        return;
      }
      if (e.message === 'LOCKED') return toast(t('locked'), 'err');
      toast(t(`errors.${e.message}`) || t('errors.GENERIC'), 'err', 3500);
    }
  }

  async function doRedeem(c) {
    const ok = await modal(`<h3>${esc(t('confirmRedeem'))}</h3><div class="row" style="margin-top:14px"><button type="button" class="btn" data-cancel>${esc(t('cancel'))}</button><span class="spacer"></span><button class="btn accent">${esc(t('redeem'))}</button></div>`);
    if (!ok) return;
    try {
      const r = await api('POST', `/api/staff/customer/${c.id}/redeem`);
      toast(t('redeemed'), 'gift');
      renderCustomer(r.customer);
    } catch (e) {
      if (e.status === 401) return refresh();
      toast(t(`errors.${e.message}`) || t('errors.GENERIC'), 'err');
    }
  }

  async function showLink(id) {
    const r = await api('GET', `/api/staff/customer/${id}/link`);
    await modal(`<h3>${esc(t('cardLink'))}</h3><p class="muted">${esc(t('cardLinkHint'))}</p><div class="qr-box" style="margin:0 auto">${r.qr}</div>
      <div class="row" style="margin-top:14px"><span class="spacer"></span><button type="button" class="btn" data-cancel>${esc(t('back'))}</button></div>`);
  }

  refresh();
})();
