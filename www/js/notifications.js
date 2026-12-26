const Notify = (() => {
  const C = typeof Calc !== 'undefined' ? Calc : require('./calculations.js');
  const TYPES = { period: 'Upcoming Period', daily: 'Daily Logging', medication: 'Medication', wellness: 'Wellness' };
  const local = (date, time) => new Date(`${date}T${time}:00`);
  // Next occurrence of each enabled reminder, soonest first
  const upcoming = (reminders, summary, now) => reminders.filter(r => r.enabled).map(r => {
    let at = null;
    const today = new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    if (r.type === 'period') { if (summary?.next) at = local(C.add(summary.next, -r.daysBefore), r.time); }
    else if (r.repeat === 'daily') { at = local(today, r.time); if (at <= now) at = local(C.add(today, 1), r.time); }
    else at = local(r.date, r.time);
    return { r, at };
  }).filter(x => x.at > now).sort((a, b) => a.at - b.at);
  const plugin = () => window.Capacitor?.isNativePlatform() ? window.Capacitor.Plugins.LocalNotifications : null;
  let queue = Promise.resolve();
  // Rebuild all pending Android notifications from the saved reminders
  const sync = () => (queue = queue.catch(() => {}).then(async () => {
    const api = plugin(); if (!api) return 'web';
    const pending = await api.getPending();
    if (pending.notifications.length) await api.cancel({ notifications: pending.notifications.map(n => ({ id: n.id })) });
    if ((await api.checkPermissions()).display !== 'granted') return 'denied';
    const profile = await DB.get('UserProfile', 'me') || {};
    const summary = C.summary(profile, await DB.all('PeriodRecords'), Profile.today());
    const notifications = upcoming(await DB.all('Reminders'), summary, new Date()).map(({ r, at }) => ({
      id: r.nid, title: typeof Brand !== 'undefined' ? Brand.name() : 'LunaBloom', body: r.details ? r.title : 'You have a reminder',
      schedule: r.repeat === 'daily' && r.type !== 'period' ? { on: { hour: at.getHours(), minute: at.getMinutes() }, allowWhileIdle: true } : { at, allowWhileIdle: true }
    }));
    if (notifications.length) await api.schedule({ notifications });
    return 'ok';
  }));
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const button = (t, onclick) => el('button', { type: 'button', className: 'btn', textContent: t, onclick });
  const select = (pairs, value) => { const s = el('select', {}, ...pairs.map(([v, t]) => el('option', { value: v, textContent: t }))); s.value = value; return s; };
  const render = () => {
    const box = el('div', {}, 'Loading…');
    let editing = null, note = '';
    const fail = () => box.replaceChildren(card('Reminders could not be updated', 'Open this screen again and check your list.', 'error'));
    const save = async (action, r, remove) => {
      if (remove) await DB.remove('Reminders', r.id); else await DB.put('Reminders', r);
      const history = (await DB.get('Settings', 'reminderHistory'))?.value || [];
      history.unshift(`${new Date().toLocaleString()}: ${action} "${r.title}"`);
      await DB.put('Settings', { key: 'reminderHistory', value: history.slice(0, 30) });
      if (!remove && r.enabled) await plugin()?.requestPermissions();
      const state = await sync();
      note = state === 'denied' ? 'Saved, but notifications are blocked. Allow them in Android settings.' : state === 'web' ? 'Saved. Reminders only ring in the Android app.' : 'Saved.';
      editing = null; await draw();
    };
    const draw = async () => {
      const all = await DB.all('Reminders'), history = (await DB.get('Settings', 'reminderHistory'))?.value || [];
      const e = editing || { type: 'daily', title: '', time: '20:00', repeat: 'daily', daysBefore: 2 };
      const msg = el('p', { role: 'status', className: 'toast', textContent: note });
      const type = select(Object.entries(TYPES), e.type), title = el('input', { maxLength: 60, value: e.title });
      const time = el('input', { type: 'time', value: e.time });
      const repeat = select([['daily', 'Every day'], ['once', 'Once']], e.repeat === 'once' ? 'once' : 'daily');
      const date = el('input', { type: 'date', min: Profile.today(), value: e.date || Profile.today() });
      const before = el('input', { type: 'number', min: 0, max: 7, value: e.daysBefore ?? 2 });
      const details = el('input', { type: 'checkbox', checked: !!e.details });
      const rRepeat = el('label', {}, 'Repeat', repeat), rDate = el('label', {}, 'Date', date), rBefore = el('label', {}, 'Days before the estimated period', before);
      const show = () => { const p = type.value === 'period'; rBefore.hidden = !p; rRepeat.hidden = p; rDate.hidden = p || repeat.value !== 'once'; };
      type.onchange = repeat.onchange = show; show();
      const form = el('section', { className: 'card' }, el('h2', { textContent: editing ? 'Edit reminder' : 'New reminder' }),
        el('label', {}, 'Type', type), el('label', {}, 'Name', title), el('label', {}, 'Time', time), rRepeat, rDate, rBefore,
        el('label', { className: 'check' }, details, 'Show the name in the notification'),
        button('Save reminder', () => {
          const d = Number(before.value);
          const r = { id: editing?.id || DB.newId(), nid: editing?.nid || Math.floor(Math.random() * 2e9) + 1, type: type.value,
            title: title.value.trim() || TYPES[type.value], time: time.value, repeat: type.value === 'period' ? 'cycle' : repeat.value,
            date: date.value, daysBefore: d, details: details.checked, enabled: true };
          if (!r.time) msg.textContent = 'Choose a time.';
          else if (r.type === 'period' && !(Number.isInteger(d) && d >= 0 && d <= 7)) msg.textContent = 'Choose 0 to 7 days.';
          else if (r.repeat === 'once' && !(local(r.date, r.time) > new Date())) msg.textContent = 'Choose a future date and time.';
          else save(editing ? 'Changed' : 'Added', r).catch(fail);
        }));
      if (editing) form.append(button('Cancel', () => { editing = null; draw().catch(fail); }));
      const list = el('section', { className: 'card' }, el('h2', { textContent: 'Your reminders' }));
      for (const r of all) {
        const del = button('Delete', () => { if (!del.dataset.armed) { del.dataset.armed = 1; del.textContent = 'Tap again to delete'; return; } save('Deleted', r, true).catch(fail); });
        const when = r.type === 'period' ? `${r.daysBefore} day(s) before the estimate` : r.repeat === 'daily' ? 'every day' : r.date;
        list.append(el('p', { textContent: `${r.title}: ${r.time}, ${when} (${r.repeat === 'once' && !(local(r.date, r.time) > new Date()) ? 'time passed' : r.enabled ? 'on' : 'off'})` }),
          button(r.enabled ? 'Turn off' : 'Turn on', () => save(r.enabled ? 'Turned off' : 'Turned on', { ...r, enabled: !r.enabled }).catch(fail)),
          button('Edit', () => { editing = r; note = ''; draw().catch(fail); }), del);
      }
      if (!all.length) list.append(el('p', { textContent: 'No reminders yet.' }));
      box.replaceChildren(form, list,
        card('Reminder history', history.join('; ') || 'No changes yet.'),
        card('Good to know', 'History lists your changes, not delivered notifications. Android may delay reminders to save battery.' + (plugin() ? '' : ' This browser version cannot ring reminders.')), msg);
    };
    draw().catch(fail);
    return box;
  };
  return { upcoming, sync, render };
})();
if (typeof module !== 'undefined') module.exports = Notify;
