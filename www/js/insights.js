const Insights = (() => {
  const C = typeof Calc !== 'undefined' ? Calc : require('./calculations.js');
  const tally = list => Object.entries(list.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1]);
  // Recorded data only: the profile estimates are deliberately not passed in
  const compute = (records, logs, moods, today) => {
    const stats = C.summary({}, records, today);
    const starts = records.map(r => r.startDate).sort();
    const cycles = C.cycles({}, records, starts).filter(g => g.days <= 90 && !g.missed).map(g => ({ start: g.from, length: g.days })).slice(-6);
    const periodDays = new Set();
    for (const r of records) {
      const age = C.diff(r.startDate, today), end = r.endDate || (age >= 0 && age < 15 ? today : r.startDate);
      for (let d = r.startDate; d <= end; d = C.add(d, 1)) periodDays.add(d);
    }
    const sick = logs.filter(l => Object.keys(l.symptoms || {}).length);
    const symptoms = tally(sick.flatMap(l => Object.keys(l.symptoms))).map(([name, days]) => ({ name, days, inPeriod: sick.filter(l => l.symptoms[name] && periodDays.has(l.date)).length }));
    const [y, m] = today.split('-').map(Number);
    const months = [0, 1, 2].map(n => {
      const key = new Date(Date.UTC(y, m - 1 - n, 1)).toISOString().slice(0, 7), inside = d => d.startsWith(key);
      const mine = moods.filter(x => inside(x.date)), water = {};
      for (const x of mine) if (x.water != null) water[x.date] = (water[x.date] || 0) + x.water;
      const w = Object.values(water);
      return { key, periodDays: [...periodDays].filter(inside).length, symptomDays: sick.filter(l => inside(l.date)).length,
        mood: tally(mine.flatMap(x => x.moods))[0]?.[0] || null, water: w.length ? +(w.reduce((a, b) => a + b) / w.length).toFixed(1) : null };
    });
    return { stats, cycles, symptoms, moods: tally(moods.flatMap(x => x.moods)), months };
  };
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const section = (title, ...kids) => el('section', { className: 'card' }, el('h2', { textContent: title }), ...kids);
  const bars = rows => {
    const max = Math.max(...rows.map(r => r[1]));
    return rows.map(([label, value, note]) => el('label', {}, `${label}: ${note}`, el('progress', { max, value })));
  };
  const render = () => {
    const box = el('div', {}, 'Loading…');
    Promise.all(['PeriodRecords', 'DailyLogs', 'MoodRecords'].map(DB.all)).then(([records, logs, moods]) => {
      const r = compute(records, logs, moods, Profile.today()), s = r.stats;
      const p = text => el('p', { textContent: text });
      const has = v => v ? `${v} days` : 'Not enough data';
      const average = r.cycles.length ? Math.round(r.cycles.reduce((a, c) => a + c.length, 0) / r.cycles.length) : null;
      const nice = (d, o) => new Date(d + 'T00:00').toLocaleDateString(undefined, o);
      box.replaceChildren(
        section('Your cycles', p(`Average Cycle: ${has(average)}`), p(`Shortest: ${has(s?.shortest)}`), p(`Longest: ${has(s?.longest)}`),
          p(`Average Period: ${has(s?.periodBasis === 'recorded periods' && s.periodLength)}`), p(`Regularity: ${s?.regularity || 'Not enough data'}`), p('Based on up to the last 6 recorded cycles and periods.'), ...(s?.suspects.length ? [p('Some cycles look unusually long. Answer the question on Home so these figures are right.')] : [])),
        section('Cycle length trend', ...(r.cycles.length ? bars(r.cycles.map(c => [nice(c.start, { month: 'short', year: 'numeric', day: 'numeric' }), c.length, `${c.length} days`])) : [p('Record two period starts to see a trend.')])),
        section('Symptom patterns', ...(r.symptoms.length ? bars(r.symptoms.slice(0, 8).map(x => [x.name, x.days, `${x.days} day(s), ${x.inPeriod} during periods`])) : [p('No symptoms logged yet.')])),
        section('Mood patterns', ...(r.moods.length ? bars(r.moods.map(([name, n]) => [name, n, `${n} time(s)`])) : [p('No moods logged yet.')])),
        section('Month by month', ...r.months.flatMap(m => [el('h3', { textContent: nice(m.key + '-01', { month: 'long', year: 'numeric' }) }),
          p(`Period days: ${m.periodDays}. Symptom days: ${m.symptomDays}. Top mood: ${m.mood || 'none logged'}. Water per logged day: ${m.water ?? 'none logged'}${m.water == null ? '' : ' glasses'}.`)])),
        p('These show what you logged. Days you did not log are not counted, and patterns do not show a cause.'));
    }).catch(() => box.replaceChildren(card('Could not load insights', 'Close and reopen the app.', 'error')));
    return box;
  };
  return { compute, render };
})();
if (typeof module !== 'undefined') module.exports = Insights;
