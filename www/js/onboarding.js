const Profile = (() => {
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const field = (label, control) => el('label', {}, label, control);
  const select = (name, pairs, value) => {
    const s = el('select', { name }, ...pairs.map(([v, t]) => el('option', { value: v, textContent: t })));
    s.value = value; return s;
  };
  // Number choice with "I don't know" and a custom entry
  const choice = (name, label, from, to, min, max, value) => {
    const pairs = [['', 'I don’t know']];
    for (let i = from; i <= to; i++) pairs.push([String(i), `${i} days`]);
    pairs.push(['custom', 'Custom']);
    const custom = value != null && (value < from || value > to);
    const s = select(name, pairs, custom ? 'custom' : String(value ?? ''));
    const input = el('input', { name: name + 'Custom', type: 'number', min, max, step: 1, value: custom ? value : '' });
    const wrap = field(`Custom ${label.toLowerCase()} (${min} to ${max} days)`, input);
    const sync = () => { const on = s.value === 'custom'; wrap.hidden = !on; input.disabled = !on; input.required = on; };
    s.onchange = sync; sync();
    return [field(label, s), wrap];
  };
  const form = (old = {}, onSaved) => {
    const msg = el('p', { role: 'alert' });
    const save = el('button', { className: 'btn', textContent: 'Save' });
    const f = el('form', { className: 'card' },
      el('p', { textContent: 'Every field is optional. Leave blank anything you don’t know.' }),
      field('Name or nickname', el('input', { name: 'nickname', maxLength: 30, value: old.nickname ?? '' })),
      field('First day of your last period', el('input', { name: 'lastPeriodStart', type: 'date', max: today(), value: old.lastPeriodStart ?? '' })),
      ...choice('cycleLength', 'Average cycle length', 21, 35, 15, 90, old.cycleLength),
      ...choice('periodLength', 'Average period duration', 2, 8, 1, 15, old.periodLength),
      field('Cycle regularity', select('regularity', [['unsure', 'Not sure'], ['regular', 'Regular'], ['somewhat', 'Somewhat irregular'], ['irregular', 'Irregular']], old.regularity ?? 'unsure')),
      field('Age', el('input', { name: 'age', type: 'number', min: 8, max: 80, step: 1, value: old.age ?? '' })),
      field('Week starts on', select('weekStart', [['1', 'Monday'], ['0', 'Sunday']], String(old.weekStart ?? 1))),
      save, msg);
    f.onsubmit = async e => {
      e.preventDefault();
      const v = n => f.elements[n].value.trim();
      const num = n => v(n) === '' ? null : Number(v(n) === 'custom' ? v(n + 'Custom') : v(n));
      const profile = { id: 'me', nickname: v('nickname'), lastPeriodStart: v('lastPeriodStart') || null,
        cycleLength: num('cycleLength'), periodLength: num('periodLength'), regularity: v('regularity'),
        age: v('age') === '' ? null : Number(v('age')), weekStart: Number(v('weekStart')), updatedAt: new Date().toISOString() };
      if (profile.lastPeriodStart > today()) { msg.textContent = 'The last period date cannot be in the future.'; return; }
      save.disabled = true;
      try { await DB.put('UserProfile', profile); onSaved(); }
      catch { msg.textContent = 'Could not save. Please try again.'; save.disabled = false; }
    };
    return f;
  };
  const welcome = (view, done) => {
    const start = el('button', { className: 'btn', textContent: `Set up ${Brand.name()}` });
    start.onclick = () => view.replaceChildren(form({}, done));
    view.replaceChildren(
      card(`Welcome to ${Brand.name()}`, 'Keep track of your periods and wellbeing in a private journal.', 'hero'),
      card('Your privacy', 'What you enter is stored only on this device. There is no account and nothing is uploaded. It is not yet locked or encrypted. Uninstalling the app erases it.'),
      card('Medical disclaimer', DISCLAIMER), start);
  };
  return { today, form, welcome, get: () => DB.get('UserProfile', 'me') };
})();
