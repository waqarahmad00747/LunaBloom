const Cal = (() => {
  const C = typeof Calc !== 'undefined' ? Calc : require('./calculations.js');
  // date -> set of marks: actual, entered, predicted, fertile, ovulation
  const marks = (profile, records, today) => {
    const map = {}, put = (d, m) => (map[d] ||= new Set()).add(m);
    for (const r of records) {
      const age = C.diff(r.startDate, today);
      const end = r.endDate || (age >= 0 && age < 15 ? today : r.startDate);
      for (let d = r.startDate; d <= end; d = C.add(d, 1)) put(d, 'actual');
    }
    const p = profile.lastPeriodStart;
    if (p && !records.some(r => Math.abs(C.diff(r.startDate, p)) < 15)) put(p, 'entered');
    const s = C.summary(profile, records, today);
    if (!s?.next || s.left < 0) return map;
    for (let k = 0; k < 12; k++) {
      const start = C.add(s.next, k * s.length);
      for (let i = 0; i < (s.periodLength || 1); i++) if (C.add(start, i) >= today) put(C.add(start, i), 'predicted');
      for (let i = s.early - 19; i <= s.late - 13; i++) {
        const d = C.add(start, i);
        if (d >= today && !map[d]?.has('actual')) put(d, i === -14 ? 'ovulation' : 'fertile');
      }
    }
    return map;
  };
  const NAMES = { actual: 'Recorded Period', entered: 'Start Date You Entered at Setup', predicted: 'Predicted Period (Estimate)', fertile: 'Fertile Window (Estimate)', ovulation: 'Ovulation (Estimate)' };
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const nice = (d, o) => new Date(d + 'T00:00Z').toLocaleDateString(undefined, { ...o, timeZone: 'UTC' });
  const render = profile => {
    const box = el('div', {}, 'Loading…');
    DB.all('PeriodRecords').then(records => {
      const today = Profile.today(), map = marks(profile, records, today);
      let month = today.slice(0, 7), selected = today;
      const draw = () => {
        const first = month + '-01', y = +month.slice(0, 4), m = +month.slice(5);
        const count = new Date(Date.UTC(y, m, 0)).getUTCDate(), ws = profile.weekStart ?? 1;
        const blank = (new Date(first + 'T00:00Z').getUTCDay() - ws + 7) % 7;
        const go = (text, label, n) => {
          const b = el('button', { textContent: text, ariaLabel: label });
          b.onclick = () => { month = new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); selected = month + '-01'; draw(); };
          return b;
        };
        const head = el('div', { className: 'month' }, go('‹', 'Previous month', -1), el('h2', { textContent: nice(first, { month: 'long', year: 'numeric' }) }), go('›', 'Next month', 1));
        const grid = el('div', { className: 'grid' });
        for (let i = 0; i < 7; i++) grid.append(el('small', { textContent: nice(C.add('2023-01-01', (ws + i) % 7), { weekday: 'narrow' }) }));
        for (let i = 0; i < blank; i++) grid.append(el('span'));
        for (let i = 1; i <= count; i++) {
          const d = `${month}-${String(i).padStart(2, '0')}`, tags = [...(map[d] || [])];
          const b = el('button', { textContent: i, className: ['day', ...tags, d === today ? 'today' : '', d === selected ? 'sel' : ''].join(' '), ariaLabel: [nice(d, { dateStyle: 'long' }), ...tags.map(t => NAMES[t])].join(', ') });
          b.onclick = () => { selected = d; draw(); };
          grid.append(b);
        }
        const info = [...(map[selected] || [])].map(t => NAMES[t]).join('. ') || 'Nothing recorded or estimated.';
        const legend = el('section', { className: 'card' }, ...Object.entries(NAMES).map(([k, t]) => el('p', {}, el('i', { className: 'key ' + k }), t)));
        const starts = records.map(r => r.startDate).sort();
        const history = starts.map((s, i) => `${nice(s, { dateStyle: 'medium' })}${starts[i + 1] ? `: ${C.diff(s, starts[i + 1])}-day cycle${records.some(r => r.startDate === starts[i + 1] && r.gap?.from === s && r.gap.missed) ? ' (period missed, not counted)' : ''}` : ': latest'}`).reverse();
        box.replaceChildren(el('section', { className: 'card' }, head, grid), card(nice(selected, { dateStyle: 'long' }), info), legend,
          card('Past cycles', history.join('; ') || 'No recorded periods yet.'), el('p', { textContent: 'Estimates are not contraception or medical advice.' }));
      };
      draw();
    }).catch(() => box.replaceChildren(card('Could not load the calendar', 'Close and reopen the app.', 'error')));
    return box;
  };
  return { marks, render };
})();
if (typeof module !== 'undefined') module.exports = Cal;
