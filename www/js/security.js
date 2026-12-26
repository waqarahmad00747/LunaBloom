const Security = (() => {
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const button = (t, onclick) => el('button', { type: 'button', className: 'btn', textContent: t, onclick });
  const pinInput = () => el('input', { type: 'password', inputMode: 'numeric', autocomplete: 'off', maxLength: 8 });
  const config = async () => (await DB.get('Settings', 'lock'))?.value;
  const store = value => DB.put('Settings', { key: 'lock', value });
  const derive = async (pin, salt, iterations) => {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    return Array.from(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(salt), iterations }, key, 256))).join();
  };
  // Returns '' when correct, otherwise the message to show. Five failures cause a 30 second wait.
  const check = async pin => {
    const c = await config(), now = Date.now();
    if (c.until > now) return `Too many attempts. Wait ${Math.ceil((c.until - now) / 1000)} seconds.`;
    if (await derive(pin, c.salt, c.iterations) === c.hash) { await store({ ...c, fails: 0, until: 0 }); return ''; }
    const fails = (c.fails || 0) + 1;
    await store({ ...c, fails, until: fails >= 5 ? now + 30000 : 0 });
    return 'Incorrect PIN.';
  };
  const erase = async () => {
    const api = window.Capacitor?.isNativePlatform() ? window.Capacitor.Plugins.LocalNotifications : null;
    if (api) {
      const p = await api.getPending();
      if (p.notifications.length) await api.cancel({ notifications: p.notifications.map(n => ({ id: n.id })) });
      await api.removeAllDeliveredNotifications?.();
    }
    await LunaBackup.clear();
    localStorage.removeItem('app_theme');
    for (const s of DB.stores) for (const r of await DB.all(s)) await DB.remove(s, r[s === 'Settings' ? 'key' : 'id']);
    location.reload();
  };
  const behind = on => [...document.body.children].filter(n => !n.classList.contains('lock')).forEach(n => { n.inert = on; n.style.visibility = on ? 'hidden' : ''; });
  let locked = null;
  const lock = () => locked || (locked = new Promise(done => {
    behind(true);
    const pin = pinInput(), msg = el('p', { role: 'alert' });
    const submit = async () => {
      try { const problem = await check(pin.value); pin.value = ''; if (problem) { msg.textContent = problem; return; } }
      catch { msg.textContent = 'Could not check the PIN. Close and reopen the app.'; return; }
      screen.remove(); behind(false); locked = null; done();
    };
    pin.onkeydown = e => { if (e.key === 'Enter') submit(); };
    const forgot = button('Forgot PIN: erase everything', () => {
      if (!forgot.dataset.armed) { forgot.dataset.armed = 1; forgot.textContent = 'Tap again to erase all data'; return; }
      erase().catch(() => { msg.textContent = 'Could not erase the data.'; });
    });
    const screen = el('div', { className: 'lock' }, el('section', { className: 'card' }, el('h2', { textContent: `${Brand.name()} is locked` }),
      el('label', {}, 'Enter your PIN', pin), button('Unlock', submit), msg, forgot), document.querySelector('footer').cloneNode(true));
    document.body.append(screen); pin.focus();
  }));
  let hiddenAt = 0, current;
  const gate = async () => {
    current = await config();
    document.addEventListener('visibilitychange', () => {
      if (!current) return;
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); if (!current.auto) lock(); }
      else if (hiddenAt && Date.now() - hiddenAt >= current.auto * 60000) lock();
    });
    if (current) await lock();
  };
  const render = () => {
    const box = el('div', {}, 'Loading…');
    const fail = () => box.replaceChildren(card('Security settings failed', 'Open this screen again. Your change may not be saved.', 'error'));
    const draw = async (note = '') => {
      current = await config();
      const msg = el('p', { role: 'status', className: 'toast', textContent: note });
      const old = pinInput(), pin = pinInput(), again = pinInput();
      const auto = el('select', {}, ...[[0, 'Immediately'], [1, 'After 1 minute'], [5, 'After 5 minutes']].map(([v, t]) => el('option', { value: v, textContent: t })));
      auto.value = current?.auto ?? 0;
      const verified = async () => { if (!current) return true; const problem = await check(old.value); if (problem) msg.textContent = problem; return !problem; };
      const lockCard = el('section', { className: 'card' }, el('h2', { textContent: current ? 'PIN lock is on' : 'Set a PIN lock' }));
      if (current) lockCard.append(el('label', {}, 'Current PIN', old));
      lockCard.append(el('label', {}, 'New PIN (4 to 8 digits)', pin), el('label', {}, 'Repeat new PIN', again), el('label', {}, 'Lock when you leave the app', auto),
        button('Save PIN', async () => {
          try {
            if (!/^\d{4,8}$/.test(pin.value) || pin.value !== again.value) { msg.textContent = 'Enter the same 4 to 8 digits twice.'; return; }
            if (!await verified()) return;
            const salt = Array.from(crypto.getRandomValues(new Uint8Array(16))), iterations = 210000;
            await store({ salt, iterations, hash: await derive(pin.value, salt, iterations), auto: +auto.value });
            await draw('PIN saved.');
          } catch { fail(); }
        }));
      if (current) lockCard.append(
        button('Save lock timing', async () => { try { if (await verified()) { await store({ ...await config(), auto: +auto.value }); await draw('Timing saved.'); } } catch { fail(); } }),
        button('Turn PIN off', async () => { try { if (await verified()) { await DB.remove('Settings', 'lock'); await draw('PIN turned off.'); } } catch { fail(); } }));
      const word = el('input', { autocomplete: 'off' });
      const wipe = el('section', { className: 'card' }, el('h2', { textContent: 'Delete all data' }),
        el('p', { textContent: 'Permanently removes your profile, records, reminders, settings and PIN from this app. This cannot be undone.' }),
        el('label', {}, 'Type DELETE to confirm', word),
        button('Delete everything', () => { if (word.value.trim() !== 'DELETE') { msg.textContent = 'Type DELETE in capital letters first.'; return; } erase().catch(fail); }));
      box.replaceChildren(lockCard,
        card('What is stored, and where', 'Your profile, periods, daily logs, moods, custom symptoms, reminders and settings are kept in this app’s database on this device. Nothing is sent to a server.'),
        card('What the PIN does not do', 'It blocks casual access to the screen. It does not encrypt your records, so someone with technical access to the device or browser could read them. Keep your device locked too.'),
        wipe, msg);
    };
    draw().catch(fail);
    return box;
  };
  return { gate, render, check, erase };
})();
