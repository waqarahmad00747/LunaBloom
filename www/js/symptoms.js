const Symptoms = (() => {
  const BASE = ['Cramps', 'Headache', 'Back pain', 'Bloating', 'Breast tenderness', 'Acne', 'Fatigue', 'Nausea', 'Food cravings'];
  const LEVELS = ['None', 'Mild', 'Moderate', 'Severe'];
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const nice = d => new Date(d + 'T00:00').toLocaleDateString(undefined, { dateStyle: 'medium' });
  const has = l => Object.keys(l.symptoms || {}).length || l.symptomNotes;
  const text = l => [...Object.entries(l.symptoms || {}).map(([n, v]) => `${n} (${LEVELS[v].toLowerCase()})`), l.symptomNotes].filter(Boolean).join(', ');
  const button = (t, onclick) => el('button', { type: 'button', className: 'btn', textContent: t, onclick });
  const render = () => {
    const box = el('div', {}, 'Loading…');
    let day = Profile.today(), filter = '', note = '';
    const fail = () => box.replaceChildren(card('Could not access your records', 'Open the Log tab again. Your last change may not be saved.', 'error'));
    // Re-read before writing so flow and notes on the same day are kept
    const write = async (date, symptoms, symptomNotes) => {
      const old = await DB.get('DailyLogs', date) || { id: date, date };
      const next = { ...old, symptoms, symptomNotes };
      const other = old.flow || old.spotting || old.notes;
      if (!has(next) && !other) return DB.remove('DailyLogs', date);
      return DB.put('DailyLogs', next);
    };
    const draw = async () => {
      const custom = await DB.all('Symptoms');
      const logs = (await DB.all('DailyLogs')).filter(has).sort((a, b) => b.date.localeCompare(a.date));
      const saved = logs.find(l => l.date === day) || {};
      const msg = el('p', { role: 'status', className: 'toast', textContent: note });
      const date = el('input', { type: 'date', max: Profile.today(), value: day, onchange: () => { if (date.value && date.value <= Profile.today()) { day = date.value; note = ''; draw().catch(fail); } } });
      const selects = {}, list = el('div');
      const row = name => {
        const s = el('select', {}, ...LEVELS.map((t, i) => el('option', { value: i, textContent: t })));
        s.value = saved.symptoms?.[name] || 0; selects[name] = s;
        list.append(el('label', {}, name, s));
      };
      new Set([...BASE, ...custom.map(c => c.name), ...Object.keys(saved.symptoms || {})]).forEach(row);
      const notes = el('textarea', { rows: 3, maxLength: 500, value: saved.symptomNotes || '' });
      const name = el('input', { maxLength: 30 });
      const entry = el('section', { className: 'card' }, el('h2', { textContent: 'Symptoms' }), el('label', {}, 'Date', date), list, el('label', {}, 'Symptom notes', notes),
        button('Save symptoms', () => {
          const picked = Object.fromEntries(Object.entries(selects).filter(([, s]) => +s.value).map(([n, s]) => [n, +s.value]));
          const n = notes.value.trim();
          if (!Object.keys(picked).length && !n && !has(saved)) { msg.textContent = 'Choose a symptom or add a note first.'; return; }
          write(day, picked, n).then(() => { note = 'Symptoms saved.'; return draw(); }).catch(fail);
        }));
      const mine = el('section', { className: 'card' }, el('h2', { textContent: 'Custom symptoms' }), el('label', {}, 'New symptom name', name),
        button('Add symptom', () => {
          const v = name.value.trim();
          if (!v || Object.keys(selects).some(k => k.toLowerCase() === v.toLowerCase())) { msg.textContent = 'Enter a new, different name.'; return; }
          DB.put('Symptoms', { id: DB.newId(), name: v }).then(() => { row(v); name.value = ''; msg.textContent = 'Added to the list.'; }).catch(fail);
        }));
      for (const c of custom) mine.append(el('p', { textContent: c.name }), button('Remove from list', () => DB.remove('Symptoms', c.id).then(() => { note = 'Removed. Past entries are kept.'; return draw(); }).catch(fail)));

      const pick = el('select', { onchange: () => { filter = pick.value; note = ''; draw().catch(fail); } },
        ...['', ...new Set(logs.flatMap(l => Object.keys(l.symptoms || {})))].map(n => el('option', { value: n, textContent: n || 'All symptoms' })));
      pick.value = filter; if (pick.value !== filter) filter = pick.value = '';
      const shown = logs.filter(l => !filter || l.symptoms?.[filter]);
      const history = el('section', { className: 'card' }, el('h2', { textContent: 'Symptom history' }), el('label', {}, 'Show', pick),
        el('p', { textContent: `${shown.length} day(s)` }));
      for (const l of shown.slice(0, 30)) {
        const del = button('Delete', () => {
          if (!del.dataset.armed) { del.dataset.armed = 1; del.textContent = 'Tap again to delete'; return; }
          write(l.date, {}, '').then(() => { note = 'Entry deleted.'; return draw(); }).catch(fail);
        });
        history.append(el('p', { textContent: `${nice(l.date)}: ${text(l)}` }), button('Edit', () => { day = l.date; note = ''; draw().then(() => box.scrollIntoView?.()).catch(fail); }), del);
      }
      box.replaceChildren(entry, mine, history, msg);
    };
    draw().catch(fail);
    return box;
  };
  return { render, has, text };
})();
