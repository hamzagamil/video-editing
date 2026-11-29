/* Owner dashboard. */
(function () {
  const { t, esc, api, toast, modal, fmtTime, fmtDate, langLink, stampGrid, BOOT } = window.UI;
  const root = document.getElementById('app');
  const TABS = ['dashboard', 'customers', 'activity', 'staff', 'devices', 'settings'];
  let tab = (location.hash.slice(1) || 'dashboard');
  if (!TABS.includes(tab)) tab = 'dashboard';

  const head = (right = '') => `<div class="app-head"><div class="brand"><span>${esc(BOOT.brand)} · ${esc(t('adminTitle'))}</span></div><div class="right">${right}${langLink()}</div></div>`;
  const errText = (e) => t(`adminErrors.${e.message}`) !== `adminErrors.${e.message}` ? t(`adminErrors.${e.message}`) : t(`errors.${e.message}`) !== `errors.${e.message}` ? t(`errors.${e.message}`) : t('errors.GENERIC');

  async function start() {
    const s = await api('GET', '/api/admin/session');
    if (!s.admin) return renderLogin();
    renderShell();
  }

  function renderLogin() {
    root.innerHTML = head() + `
      <form class="card form narrow" style="margin:40px auto" id="f">
        <h1 class="h2">${esc(t('adminTitle'))}</h1>
        <p class="alert" id="err" hidden></p>
        <label>${esc(t('password'))}<input type="password" name="password" required autocomplete="current-password"></label>
        <button class="btn primary big">${esc(t('login'))}</button>
      </form>`;
    root.querySelector('#f').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api('POST', '/api/admin/login', { password: e.target.password.value });
        renderShell();
      } catch (err) {
        const el = root.querySelector('#err');
        el.hidden = false;
        el.textContent = err.message === 'LOCKED' ? t('locked') : BOOT.lang === 'ar' ? 'كلمة المرور غير صحيحة' : 'Wrong password';
      }
    };
  }

  function renderShell() {
    root.innerHTML = head(`<button class="linkish" id="logout">${esc(t('logout'))}</button>`) +
      `<nav class="tabs">${TABS.map((k) => `<button data-tab="${k}" class="${k === tab ? 'active' : ''}">${esc(t(`tabs.${k}`))}</button>`).join('')}</nav><div id="view"></div>`;
    root.querySelector('#logout').onclick = async () => { await api('POST', '/api/admin/logout'); renderLogin(); };
    root.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => go(b.dataset.tab)));
    go(tab);
  }

  function go(k) {
    tab = k;
    history.replaceState(null, '', `#${k}`);
    root.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === k));
    const view = root.querySelector('#view');
    view.innerHTML = '<p class="muted">…</p>';
    ({ dashboard, customers, activity, staff, devices, settings })[k](view).catch((e) => {
      if (e.status === 401) return renderLogin();
      view.innerHTML = `<p class="alert">${esc(errText(e))}</p>`;
    });
  }

  // ------------------------------------------------------------ dashboard

  async function dashboard(view) {
    const { stats: s, wallets, baseUrl } = await api('GET', '/api/admin/overview');
    const stat = (v, label) => `<div class="stat"><b>${v}</b><span>${esc(label)}</span></div>`;
    view.innerHTML = `
      <div class="stats">
        ${stat(s.customers, t('customersTotal'))}${stat(s.newToday, t('newToday'))}${stat(s.stampsToday, t('stampsToday'))}
        ${stat(s.redeemedToday, t('redeemedToday'))}${stat(s.rewardsOutstanding, t('outstanding'))}${stat(s.overridesToday, t('overridesToday'))}
      </div>
      <div class="grid2">
        <div>
          <h2 class="h2">${esc(t('staffToday'))}</h2>
          <div class="table-wrap"><table><thead><tr><th>${esc(t('name'))}</th><th>${esc(t('stampsToday'))}</th><th>${esc(t('overridesToday'))}</th><th>${esc(t('redeemedToday'))}</th></tr></thead><tbody>
          ${s.perStaff.map((r) => `<tr><td>${esc(r.name)} ${r.flagged ? `<span class="badge danger">${esc(t('flagged'))}</span>` : ''}</td><td>${r.stamps}</td><td>${r.overrides}</td><td>${r.redeems}</td></tr>`).join('') || `<tr><td colspan="4" class="muted">—</td></tr>`}
          </tbody></table></div>
        </div>
        <div class="card stack">
          <div><b>${esc(t('walletStatus'))}</b><br>
            Apple Wallet: <span class="badge ${wallets.apple ? 'ok' : 'warn'}">${esc(wallets.apple ? t('enabled') : t('notConfigured'))}</span>
            Google Wallet: <span class="badge ${wallets.google ? 'ok' : 'warn'}">${esc(wallets.google ? t('enabled') : t('notConfigured'))}</span></div>
          <div><b>${esc(t('signupLink'))}</b><br><a class="break" href="${esc(baseUrl)}/" target="_blank">${esc(baseUrl)}/</a></div>
          <div class="row"><a class="btn" href="/poster?lang=ar" target="_blank">${esc(t('poster'))} (AR)</a><a class="btn" href="/poster?lang=en" target="_blank">${esc(t('poster'))} (EN)</a></div>
        </div>
      </div>`;
  }

  // ------------------------------------------------------------ customers

  async function customers(view, q = '') {
    const r = await api('GET', `/api/admin/customers?q=${encodeURIComponent(q)}`);
    view.innerHTML = `
      <form class="search-row" id="sf" style="margin-bottom:12px"><input name="q" value="${esc(q)}" placeholder="${esc(t('searchPhone'))}"><button class="btn primary">${esc(t('search'))}</button></form>
      <div class="table-wrap"><table><thead><tr><th>${esc(t('name'))}</th><th>${esc(t('phone'))}</th><th>${esc(t('stamps'))}</th><th>🎁</th><th>${esc(t('total'))}</th><th>${esc(t('joined'))}</th></tr></thead><tbody>
      ${r.customers.map((c) => `<tr class="click" data-id="${esc(c.id)}"><td>${esc(c.name)}</td><td dir="ltr">${esc(c.phone)}</td><td dir="ltr">${c.strip.shown}/${c.strip.total}</td><td>${c.rewardsAvailable || ''}</td><td>${c.totalStamps}</td><td>${fmtDate(c.createdAt)}</td></tr>`).join('') || `<tr><td colspan="6" class="muted">${esc(t('noResults'))}</td></tr>`}
      </tbody></table></div>`;
    view.querySelector('#sf').onsubmit = (e) => { e.preventDefault(); customers(view, e.target.q.value.trim()); };
    view.querySelectorAll('tr.click').forEach((tr) => (tr.onclick = () => customerDetail(view, tr.dataset.id)));
  }

  async function customerDetail(view, id) {
    const r = await api('GET', `/api/admin/customers/${id}`);
    const c = r.customer;
    view.innerHTML = `
      <button class="btn" id="back" style="margin-bottom:12px">← ${esc(t('back'))}</button>
      <div class="grid2">
        <div class="card">
          <div class="cust-head"><div><div class="cust-name">${esc(c.name)}</div><div class="muted small" dir="ltr">${esc(c.phone)} · <span class="mono">${esc(c.id)}</span></div></div>
          <div class="center"><div class="big-count" dir="ltr">${c.strip.shown}/${c.strip.total}</div></div></div>
          ${stampGrid(c)}
          <p>🎁 ${esc(t('rewardsReady'))}: <b>${c.rewardsAvailable}</b> · ${esc(t('types.redeem'))}: <b>${c.rewardsRedeemed}</b> · ${esc(t('total'))}: <b>${c.totalStamps}</b></p>
          <form class="row" id="adj"><b>${esc(t('adjust'))}</b><input name="delta" type="number" min="-100" max="100" required style="width:90px" dir="ltr"><input name="note" placeholder="${esc(t('adjustNote'))}" style="flex:1;min-width:140px"><button class="btn primary">${esc(t('apply'))}</button></form>
        </div>
        <div class="card stack"><b>${esc(t('cardLink'))}</b><div class="qr-box">${r.cardQr}</div><a class="break small" href="${esc(r.cardUrl)}" target="_blank">${esc(r.cardUrl)}</a></div>
      </div>
      <h2 class="h2">${esc(t('history'))}</h2>
      ${eventsTable(r.events, false)}`;
    view.querySelector('#back').onclick = () => customers(view);
    view.querySelector('#adj').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api('POST', `/api/admin/customers/${id}/adjust`, { delta: Number(e.target.delta.value), note: e.target.note.value });
        toast(t('saved'));
        customerDetail(view, id);
      } catch (err) { toast(errText(err), 'err'); }
    };
    bindReverse(view, () => customerDetail(view, id));
  }

  // ------------------------------------------------------------ activity log

  function eventsTable(events, withCustomer = true) {
    return `<div class="table-wrap"><table><thead><tr><th>${esc(t('when'))}</th>${withCustomer ? `<th>${esc(t('name'))}</th>` : ''}<th>${esc(t('type'))}</th><th>${esc(t('amount'))}</th><th>${esc(t('by'))}</th><th>${esc(t('device'))}</th><th>${esc(t('receipt'))}</th><th></th></tr></thead><tbody>
      ${events.map((e) => `<tr class="${e.reversed_by ? 'struck' : ''}">
        <td>${fmtTime(e.created_at)}</td>
        ${withCustomer ? `<td>${esc(e.customer_name)}</td>` : ''}
        <td>${esc(t(`types.${e.type}`))}${e.approver_name ? ` <span class="badge warn">✓ ${esc(e.approver_name)}</span>` : ''}${e.note && ['adjust', 'reverse'].includes(e.type) ? ` <span class="muted small">${esc(e.note)}</span>` : ''}</td>
        <td dir="ltr">${e.amount || ''}</td>
        <td>${esc(e.staff_name || (e.actor === 'admin' ? 'Admin' : ''))}</td>
        <td>${esc(e.device_label || '')}</td>
        <td dir="ltr">${esc(e.receipt || '')}</td>
        <td>${e.type === 'stamp' ? (e.reversed_by ? `<span class="badge">${esc(t('reversed'))}</span>` : `<button class="btn sm danger" data-rev="${e.id}">${esc(t('reverse'))}</button>`) : ''}</td>
      </tr>`).join('') || `<tr><td colspan="8" class="muted">—</td></tr>`}
    </tbody></table></div>`;
  }

  function bindReverse(view, reload) {
    view.querySelectorAll('[data-rev]').forEach((b) => (b.onclick = async () => {
      const ok = await modal(`<h3>${esc(t('confirmReverse'))}</h3><div class="row" style="margin-top:14px"><button type="button" class="btn" data-cancel>${esc(t('cancel'))}</button><span class="spacer"></span><button class="btn primary">${esc(t('reverse'))}</button></div>`);
      if (!ok) return;
      try {
        await api('POST', `/api/admin/events/${b.dataset.rev}/reverse`);
        toast(t('saved'));
        reload();
      } catch (err) { toast(errText(err), 'err'); }
    }));
  }

  async function activity(view) {
    const r = await api('GET', '/api/admin/events');
    view.innerHTML = eventsTable(r.events, true);
    bindReverse(view, () => activity(view));
  }

  // ------------------------------------------------------------ staff

  async function staff(view) {
    const r = await api('GET', '/api/admin/staff');
    view.innerHTML = `
      <div class="grid2">
        <div class="table-wrap"><table><thead><tr><th>${esc(t('name'))}</th><th>${esc(t('role'))}</th><th></th><th>${esc(t('actions'))}</th></tr></thead><tbody>
        ${r.staff.map((s) => `<tr><td>${esc(s.name)}</td><td>${esc(s.role === 'manager' ? t('roleManager') : t('roleStaff'))}</td>
          <td><span class="badge ${s.active ? 'ok' : ''}">${esc(s.active ? t('active') : t('inactive'))}</span></td>
          <td class="row"><button class="btn sm" data-pin="${s.id}">${esc(t('resetPin'))}</button><button class="btn sm ${s.active ? 'danger' : ''}" data-toggle="${s.id}" data-active="${s.active}">${esc(s.active ? t('deactivate') : t('activate'))}</button></td></tr>`).join('') || `<tr><td colspan="4" class="muted">—</td></tr>`}
        </tbody></table></div>
        <form class="card form" id="add">
          <b>${esc(t('addStaff'))}</b>
          <label>${esc(t('name'))}<input name="name" required maxlength="40"></label>
          <label>${esc(t('pin'))}<input name="pin" required inputmode="numeric" pattern="\\d{4,8}" autocomplete="off" dir="ltr"></label>
          <label>${esc(t('role'))}<select name="role"><option value="staff">${esc(t('roleStaff'))}</option><option value="manager">${esc(t('roleManager'))}</option></select></label>
          <button class="btn primary">${esc(t('save'))}</button>
        </form>
      </div>`;
    view.querySelector('#add').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api('POST', '/api/admin/staff', Object.fromEntries(new FormData(e.target)));
        toast(t('saved'));
        staff(view);
      } catch (err) { toast(errText(err), 'err'); }
    };
    view.querySelectorAll('[data-toggle]').forEach((b) => (b.onclick = async () => {
      await api('PATCH', `/api/admin/staff/${b.dataset.toggle}`, { active: b.dataset.active !== '1' });
      staff(view);
    }));
    view.querySelectorAll('[data-pin]').forEach((b) => (b.onclick = async () => {
      const v = await modal(`<h3>${esc(t('resetPin'))}</h3><label>${esc(t('newPin'))}<input name="pin" required inputmode="numeric" pattern="\\d{4,8}" autocomplete="off" dir="ltr"></label>
        <div class="row" style="margin-top:14px"><button type="button" class="btn" data-cancel>${esc(t('cancel'))}</button><span class="spacer"></span><button class="btn primary">${esc(t('save'))}</button></div>`);
      if (!v) return;
      try {
        await api('PATCH', `/api/admin/staff/${b.dataset.pin}`, { pin: v.pin });
        toast(t('saved'));
      } catch (err) { toast(errText(err), 'err'); }
    }));
  }

  // ------------------------------------------------------------ devices

  async function devices(view) {
    const r = await api('GET', '/api/admin/devices');
    const statusBadge = (s) => `<span class="badge ${s === 'approved' ? 'ok' : s === 'pending' ? 'warn' : 'danger'}">${esc(t(s))}</span>`;
    view.innerHTML = r.devices.length ? `<div class="table-wrap"><table><thead><tr><th>${esc(t('pairingCode'))}</th><th>${esc(t('device'))}</th><th></th><th>${esc(t('lastSeen'))}</th><th>${esc(t('actions'))}</th></tr></thead><tbody>
      ${r.devices.map((d) => `<tr><td class="mono"><b>${esc(d.pairing_code)}</b>${d.id === r.currentDeviceId ? ' ★' : ''}</td><td>${esc(d.label || '')}<div class="muted small" style="max-width:260px;overflow:hidden;text-overflow:ellipsis">${esc(d.user_agent)}</div></td>
        <td>${statusBadge(d.status)}</td><td>${fmtTime(d.last_seen_at || d.created_at)}</td>
        <td class="row">${d.status !== 'approved' ? `<button class="btn sm primary" data-approve="${d.id}">${esc(t('approveDevice'))}</button>` : ''}${d.status !== 'revoked' ? `<button class="btn sm danger" data-revoke="${d.id}">${esc(t('revoke'))}</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>` : `<p class="note">${esc(t('noDevices'))}</p>`;
    view.querySelectorAll('[data-approve]').forEach((b) => (b.onclick = async () => {
      const v = await modal(`<h3>${esc(t('approveDevice'))}</h3><label>${esc(t('deviceLabel'))}<input name="label" required maxlength="40"></label>
        <div class="row" style="margin-top:14px"><button type="button" class="btn" data-cancel>${esc(t('cancel'))}</button><span class="spacer"></span><button class="btn primary">${esc(t('approveDevice'))}</button></div>`);
      if (!v) return;
      await api('PATCH', `/api/admin/devices/${b.dataset.approve}`, { status: 'approved', label: v.label });
      devices(view);
    }));
    view.querySelectorAll('[data-revoke]').forEach((b) => (b.onclick = async () => {
      await api('PATCH', `/api/admin/devices/${b.dataset.revoke}`, { status: 'revoked' });
      devices(view);
    }));
  }

  // ------------------------------------------------------------ settings

  async function settings(view) {
    const { settings: s } = await api('GET', '/api/admin/settings');
    const num = (k, min, max) => `<label>${esc(t(`s.${k}`))}<input type="number" name="${k}" min="${min}" max="${max}" value="${s[k]}" required dir="ltr" style="max-width:140px"></label>`;
    const chk = (k) => `<label class="check"><input type="checkbox" name="${k}" ${s[k] ? 'checked' : ''}>${esc(t(`s.${k}`))}</label>`;
    const txt = (k, area) => `<label>${esc(t(`s.${k}`))}${area ? `<textarea name="${k}" required dir="${k.endsWith('_ar') ? 'rtl' : 'ltr'}">${esc(s[k])}</textarea>` : `<input name="${k}" value="${esc(s[k])}" required dir="${k.endsWith('_ar') ? 'rtl' : 'ltr'}">`}</label>`;
    view.innerHTML = `
      <form id="sf" class="narrow" style="max-width:640px">
        <fieldset><legend>${esc(t('s.program'))}</legend>${num('stamps_required', 2, 30)}${txt('reward_ar')}${txt('reward_en')}</fieldset>
        <fieldset><legend>🎁 ${esc(t('s.welcome'))}</legend>${num('welcome_stamps', 0, 29)}${chk('welcome_on_first_purchase')}</fieldset>
        <fieldset><legend>🛡️ ${esc(t('s.security'))}</legend>${num('cooldown_minutes', 0, 1440)}${num('max_stamps_per_tx', 1, 30)}${chk('require_receipt')}${num('staff_daily_alert', 0, 10000)}</fieldset>
        <fieldset><legend>${esc(t('s.other'))}</legend>${chk('signups_open')}${txt('terms_ar', true)}${txt('terms_en', true)}</fieldset>
        <button class="btn primary big">${esc(t('save'))}</button>
      </form>`;
    view.querySelector('#sf').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      const body = {};
      for (const el of f.elements) {
        if (!el.name) continue;
        body[el.name] = el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.value;
      }
      try {
        const r = await api('PUT', '/api/admin/settings', body);
        toast(r.refreshing ? `${t('saved')} — ${t('updatingCards')}` : t('saved'), 'ok', 3500);
      } catch (err) {
        toast(errText(err) + (err.data?.max !== undefined ? ` (≤ ${err.data.max})` : ''), 'err', 4000);
      }
    };
  }

  start();
})();
