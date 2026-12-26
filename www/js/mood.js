const Mood = (() => {
  const MOODS = ['Happy', 'Calm', 'Sad', 'Irritable', 'Anxious', 'Stressed', 'Emotional'];
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const nice = d => new Date(d + 'T00:00').toLocaleDateString(undefined, { dateStyle: 'medium' });
  const button = (t, onclick, className = 'btn') => el('button', { type: 'button', className, textContent: t, onclick });
  const describe = r => [r.moods.join(', '), r.energy && `Energy: ${r.energy}`, r.sleep && `Sleep: ${r.sleep}`,
    r.water != null && `Water: ${r.water} glass(es)`, r.exercise != null && `Exercise: ${r.exercise} min`, r.notes].filter(Boolean).join('; ');
  const render = () => {
    const box = el('div', {}, 'Loading…');
    let editing = null, note = '';
    const fail = () => box.replaceChildren(card('Could not access your records', 'Open the Log tab again. Your last change may not be saved.', 'error'));
    const draw = async () => {
      const today = Profile.today(), r = editing || { moods: [] };
      const all = (await DB.all('MoodRecords')).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
      const msg = el('p', { role: 'status', className: 'toast', textContent: note });
      const date = el('input', { type: 'date', max: today, value: r.date || today });
      const chips = el('div', {}, ...MOODS.map(m => {
        const b = button(m, () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'), 'chip');
        b.setAttribute('aria-pressed', r.moods.includes(m)); return b;
      }));
      const pick = (options, value) => { const s = el('select', {}, ...['', ...options].map(v => el('option', { value: v, textContent: v || 'Not recorded' }))); s.value = value || ''; return s; };
      const energy = pick(['Low', 'Medium', 'High'], r.energy), sleep = pick(['Poor', 'Fair', 'Good'], r.sleep);
      const number = (max, value) => el('input', { type: 'number', min: 0, max, step: 1, inputMode: 'numeric', value: value ?? '' });
      const water = number(30, r.water), exercise = number(600, r.exercise);
      const notes = el('textarea', { rows: 3, maxLength: 500, value: r.notes || '' });
      const entry = el('section', { className: 'card' }, el('h2', { textContent: editing ? 'Edit entry' : 'Mood and wellness' }),
        el('label', {}, 'Date', date), chips, el('label', {}, 'Energy level', energy), el('label', {}, 'Sleep quality', sleep),
        el('label', {}, 'Water (glasses)', water), el('label', {}, 'Exercise (minutes)', exercise), el('label', {}, 'Wellness notes', notes),
        button('Save entry', () => {
          const num = i => i.value === '' ? null : Number(i.value);
          const next = { id: editing?.id || DB.newId(), date: date.value, time: editing?.time || new Date().toTimeString().slice(0, 5),
            moods: [...chips.children].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent),
            energy: energy.value, sleep: sleep.value, water: num(water), exercise: num(exercise), notes: notes.value.trim() };
          const badNumber = [water, exercise].some(i => i.validity.badInput || (i.value !== '' && !(Number.isInteger(+i.value) && +i.value >= 0 && +i.value <= +i.max)));
          if (!next.date || next.date > today) msg.textContent = 'Choose today or an earlier date.';
          else if (badNumber) msg.textContent = 'Use whole numbers: up to 30 glasses and 600 minutes.';
          else if (!describe(next)) msg.textContent = 'Record at least one item first.';
          else DB.put('MoodRecords', next).then(() => { editing = null; note = 'Entry saved.'; return draw(); }).catch(fail);
        }));
      if (editing) entry.append(button('Cancel', () => { editing = null; note = ''; draw().catch(fail); }));
      const history = el('section', { className: 'card' }, el('h2', { textContent: 'Recent entries' }));
      for (const x of all.slice(0, 20)) {
        const del = button('Delete', () => {
          if (!del.dataset.armed) { del.dataset.armed = 1; del.textContent = 'Tap again to delete'; return; }
          DB.remove('MoodRecords', x.id).then(() => { editing = null; note = 'Entry deleted.'; return draw(); }).catch(fail);
        });
        history.append(el('p', { textContent: `${nice(x.date)} (saved ${x.time}): ${describe(x)}` }),
          button('Edit', () => { editing = x; note = ''; draw().then(() => box.scrollIntoView?.()).catch(fail); }), del);
      }
      if (!all.length) history.append(el('p', { textContent: 'No entries yet.' }));
      box.replaceChildren(entry, history, msg);
    };
    draw().catch(fail);
    return box;
  };
  return { render };
})();
