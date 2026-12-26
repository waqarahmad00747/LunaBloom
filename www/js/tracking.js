const Tracking = (() => {
  const C = typeof Calc !== 'undefined' ? Calc : require('./calculations.js');
  // Returns an error message, or '' when the period record is valid
  const validate = (records, r, today) => {
    if (!r.startDate) return 'Choose a start date.';
    if (r.startDate > today || r.endDate > today) return 'Dates cannot be in the future.';
    if (r.endDate && r.endDate < r.startDate) return 'The end date is before the start date.';
    if (r.endDate && C.diff(r.startDate, r.endDate) > 14) return 'A period entry can cover at most 15 days.';
    for (const o of records.filter(o => o.id !== r.id)) {
      if (Math.abs(C.diff(o.startDate, r.startDate)) < 10) return 'Another period starts within 10 days of this date. Edit that one instead.';
      if (r.startDate <= (o.endDate || o.startDate) && (r.endDate || r.startDate) >= o.startDate) return 'These dates overlap another period.';
      if (!r.endDate && o.startDate > r.startDate) return 'Add an end date. Only the latest period can be ongoing.';
      if (!o.endDate && o.startDate < r.startDate && C.diff(o.startDate, r.startDate) < 15) return 'Add an end date to the earlier ongoing period first.';
    }
    return '';
  };
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const nice = d => new Date(d + 'T00:00').toLocaleDateString(undefined, { dateStyle: 'medium' });
  const button = (text, onclick) => el('button', { type: 'button', className: 'btn', textContent: text, onclick });
  const confirmButton = (text, fn) => {
    const b = button(text, () => { if (b.dataset.armed) return fn(); b.dataset.armed = 1; b.textContent = 'Tap again to delete'; });
    return b;
  };
  // Asks about one unusually long cycle, or lets an earlier answer be changed
  const gapCard = (g, refresh) => {
    const msg = el('p', { textContent: g.answered
      ? `${nice(g.from)} to ${nice(g.to)}: ${g.missed ? 'marked as a missed period and not counted.' : 'marked as a real cycle.'}`
      : `${g.days} days passed between ${nice(g.from)} and ${nice(g.to)}. Was a period missed here? Until you answer, it counts as one cycle.` });
    const save = gap => { const { gap: old, ...rest } = g.record; DB.put('PeriodRecords', gap ? { ...rest, gap } : rest).then(refresh, () => { msg.textContent = 'Could not save your answer.'; }); };
    const box = el('section', { className: 'card' }, el('h2', { textContent: g.answered ? 'Long cycle' : 'Was a period missed?' }), msg);
    if (g.answered) box.append(button('Change answer', () => save(null)));
    else box.append(button('Yes, one was missed', () => save({ from: g.from, missed: true })), button('No, that cycle was real', () => save({ from: g.from, missed: false })),
      el('p', { textContent: 'If you know the missed dates, add that period in the Log tab instead.' }));
    return box;
  };
  const render = profile => {
    const box = el('div', {}, 'Loading…');
    let day, editing = null, note = '';
    const fail = () => box.replaceChildren(card('Could not access your records', 'Open the Log tab again. Your last change may not be saved.', 'error'));
    const draw = async () => {
      const today = Profile.today(); day ||= today;
      const records = (await DB.all('PeriodRecords')).sort((a, b) => b.startDate.localeCompare(a.startDate));
      const logs = (await DB.all('DailyLogs')).sort((a, b) => b.date.localeCompare(a.date));
      const saved = logs.find(l => l.date === day) || { id: day, date: day };
      const done = async text => { note = text; await draw(); };

      // Daily flow, spotting and notes
      const date = el('input', { type: 'date', max: today, value: day, onchange: () => { if (date.value && date.value <= today) { day = date.value; note = ''; draw().catch(fail); } } });
      const flow = el('select', {}, ...['', 'None', 'Light', 'Medium', 'Heavy'].map(v => el('option', { value: v, textContent: v || 'Not recorded' })));
      flow.value = saved.flow || '';
      const spot = el('input', { type: 'checkbox', checked: !!saved.spotting });
      const notes = el('textarea', { maxLength: 500, rows: 3, value: saved.notes || '' });
      const daily = el('section', { className: 'card' }, el('h2', { textContent: 'Daily flow' }),
        el('label', {}, 'Date', date), el('label', {}, 'Flow', flow), el('label', { className: 'check' }, spot, 'Spotting'), el('label', {}, 'Notes', notes),
        button('Save day', () => {
          if (!flow.value && !spot.checked && !notes.value.trim()) { msg.textContent = 'Choose a flow, spotting or a note first.'; return; }
          DB.put('DailyLogs', { ...saved, flow: flow.value, spotting: spot.checked, notes: notes.value.trim() }).then(() => done('Day saved.')).catch(fail);
        }));
      if (saved.flow || saved.spotting || saved.notes) daily.append(confirmButton('Delete day', () => {
        const { flow, spotting, notes, ...rest } = saved;
        const other = Object.keys(rest).some(k => k !== 'id' && k !== 'date');
        (other ? DB.put('DailyLogs', rest) : DB.remove('DailyLogs', saved.id)).then(() => done('Day deleted.')).catch(fail);
      }));

      // Add or edit a period
      const start = el('input', { type: 'date', max: today, value: editing?.startDate || '' });
      const end = el('input', { type: 'date', max: today, value: editing?.endDate || '' });
      const period = el('section', { className: 'card' }, el('h2', { textContent: editing ? 'Edit period' : 'Add a period' }),
        el('label', {}, 'Start date', start), el('label', {}, 'End date (leave blank if ongoing)', end),
        button('Save period', () => {
          const r = { id: editing?.id || DB.newId(), startDate: start.value, endDate: end.value || null };
          const problem = validate(records, r, today);
          if (problem) { msg.textContent = problem; return; }
          DB.put('PeriodRecords', r).then(() => { editing = null; return done('Period saved.'); }).catch(fail);
        }));
      if (editing) period.append(button('Cancel', () => { editing = null; draw().catch(fail); }));

      const history = el('section', { className: 'card' }, el('h2', { textContent: 'Period history' }));
      for (const r of records) history.append(el('p', { textContent: `${nice(r.startDate)} to ${r.endDate ? nice(r.endDate) : 'ongoing'}` }),
        button('Edit', () => { editing = r; note = ''; draw().then(() => box.querySelector('.period').scrollIntoView?.()).catch(fail); }),
        confirmButton('Delete', () => DB.remove('PeriodRecords', r.id).then(() => { editing = null; return done('Period deleted.'); }).catch(fail)));
      if (!records.length) history.append(el('p', { textContent: 'No periods recorded yet.' }));
      const p = profile.lastPeriodStart;
      if (p && !records.some(r => Math.abs(C.diff(r.startDate, p)) < 15)) history.append(
        el('p', { textContent: `You entered ${nice(p)} at setup. Add it to history?` }),
        button('Fill in this date', () => { start.value = p; start.scrollIntoView?.(); }));
      period.classList.add('period');

      const recent = el('section', { className: 'card' }, el('h2', { textContent: 'Recent days' }));
      const periodDays = logs.filter(l => l.flow || l.spotting || l.notes);
      for (const l of periodDays.slice(0, 10)) recent.append(el('p', { textContent: [nice(l.date), l.flow && `Flow: ${l.flow}`, l.spotting && 'Spotting', l.notes].filter(Boolean).join(', ') }),
        button('Open', () => { day = l.date; note = ''; draw().then(() => box.scrollIntoView?.()).catch(fail); }));
      if (!periodDays.length) recent.append(el('p', { textContent: 'No days logged yet.' }));

      const msg = el('p', { role: 'status', className: 'toast', textContent: note });
      const gaps = C.cycles(profile, [...records], records.map(r => r.startDate).sort()).filter(g => g.suspect || (g.answered && g.record)).reverse();
      box.replaceChildren(daily, period, ...gaps.map(g => gapCard(g, () => draw().catch(fail))), history, recent, msg);
    };
    draw().catch(fail);
    return box;
  };
  return { validate, render, gapCard };
})();
if (typeof module !== 'undefined') module.exports = Tracking;
