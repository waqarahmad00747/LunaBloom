const Calc = (() => {
  const DAY = 864e5, num = d => Date.parse(d + 'T00:00Z') / DAY;
  const add = (d, n) => new Date((num(d) + n) * DAY).toISOString().slice(0, 10);
  const diff = (a, b) => num(b) - num(a);
  // Cycles between consecutive starts. A much longer than usual one may hide a period that was not recorded.
  // The person's answer is kept on the later record as gap: { from, missed }.
  const cycles = (profile, records, starts = records.map(r => r.startDate).sort()) => {
    const list = starts.slice(1).map((to, i) => {
      const from = starts[i], record = records.find(r => r.startDate === to);
      const answer = record?.gap?.from === from ? record.gap : null;
      return { from, to, days: diff(from, to), record, missed: answer?.missed === true, answered: !!answer };
    }).filter(g => g.days >= 15);
    const known = list.filter(g => g.days <= 90 && !g.missed).map(g => g.days).sort((a, b) => a - b);
    let usual = known.length >= 3 ? known[Math.floor((known.length - 1) / 2)] : null;
    if (profile.cycleLength) usual = Math.min(usual || profile.cycleLength, profile.cycleLength);
    const limit = usual ? Math.max(usual * 1.6, usual + 12) : 45;
    for (const g of list) g.suspect = !g.answered && !!g.record && g.days <= 90 && g.days >= limit;
    return list;
  };
  const summary = (profile, records, today) => {
    const starts = records.map(r => r.startDate);
    const given = profile.lastPeriodStart;
    if (given && !starts.some(s => Math.abs(diff(s, given)) < 15)) starts.push(given);
    starts.sort();
    const last = starts.filter(s => s <= today).pop();
    if (!last) return null;
    const all = cycles(profile, records, starts);
    const gaps = all.filter(g => g.days <= 90 && !g.missed).map(g => g.days).slice(-6);
    const mean = list => Math.round(list.reduce((a, b) => a + b, 0) / list.length);
    const length = gaps.length ? mean(gaps) : profile.cycleLength || null;
    const shortest = gaps.length ? Math.min(...gaps) : null, longest = gaps.length ? Math.max(...gaps) : null;
    const variation = gaps.length > 1 ? longest - shortest : null;
    const regularity = gaps.length < 3 ? 'Not enough recorded cycles yet' : variation <= 7 ? 'Fairly regular' : 'Variable';
    const durations = records.filter(r => r.endDate).sort((a, b) => a.startDate.localeCompare(b.startDate)).slice(-6).map(r => diff(r.startDate, r.endDate) + 1);
    const periodLength = durations.length ? mean(durations) : profile.periodLength || null;
    const day = diff(last, today) + 1;
    const record = records.find(r => r.startDate === last);
    const open = !!record && !record.endDate && day <= 15;
    const next = length ? add(last, length) : null;
    const left = next ? diff(today, next) : null;
    let phase = 'Not enough information';
    if (open) phase = 'Period (recorded)';
    else if (length && left <= 0) phase = 'Period may be due';
    else if (length) {
      const ovulation = length - 13; // cycle day, about 14 days before the next period
      phase = !record?.endDate && day <= (periodLength || 0) ? 'Menstrual'
        : day < ovulation - 1 ? 'Follicular' : day <= ovulation + 1 ? 'Around ovulation' : 'Luteal';
      phase += ' (estimate)';
    }
    // Widen windows by how much recent cycles differ from the average
    const early = length && gaps.length > 1 ? shortest - length : 0, late = length && gaps.length > 1 ? longest - length : 0;
    const at = n => next ? add(next, n) : null;
    return { suspects: all.filter(g => g.suspect).reverse(), shortest, longest, variation, regularity, periodLength, periodBasis: durations.length ? 'recorded periods' : 'your own estimate',
      early, late, nextFrom: at(early), nextTo: at(late), ovulation: at(-14), fertileFrom: at(early - 19), fertileTo: at(late - 13), last, day, length, next, left, phase, open, record, basis: gaps.length ? `average of ${gaps.length} recorded cycle(s)` : 'your own estimate' };
  };
  return { summary, cycles, add, diff };
})();
if (typeof module !== 'undefined') module.exports = Calc;
