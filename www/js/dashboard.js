const Dashboard = (() => {
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const show = d => new Date(d + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
  const ring = (day, length) => {
    const box = el('div', { className: 'ring' });
    const pct = length ? Math.min(100, day / length * 100) : 0;
    box.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="track"/><circle cx="60" cy="60" r="52" class="done" pathLength="100" stroke-dasharray="${pct} 100"/></svg>`;
    box.append(el('p', {}, el('strong', { textContent: `Day ${day}` }), length ? ` Of about ${length}` : ''));
    return box;
  };
  const fill = async (box, profile) => {
    const today = Profile.today();
    const records = await DB.all('PeriodRecords');
    const s = Calc.summary(profile, records, today);
    const out = [];
    if (s) {
      const hero = el('section', { className: 'card hero' }, ring(s.day, s.length), el('h2', { textContent: s.phase }));
      const next = !s.next ? 'Add your usual cycle length in Settings to see an estimate.'
        : s.left > 0 ? `About ${show(s.next)}, in ${s.left} day(s).`
        : s.left === 0 ? 'Estimated for today. Did your period start?'
        : `Estimated for ${show(s.next)}, ${-s.left} day(s) ago. Did your period start?`;
      out.push(hero, card('Next expected period', next + (s.next ? ` Based on ${s.length}-day cycles, ${s.basis}.` : '') + (['irregular', 'somewhat'].includes(profile.regularity) ? ' Irregular cycles make this less reliable.' : '')),
        card('Last period start', show(s.last)));
      if (s.next) out.push(card('Cycle estimates', (s.variation ? `Next period could start between ${show(s.nextFrom)} and ${show(s.nextTo)}. ` : '') +
        `This cycle: ovulation about ${show(s.ovulation)}, fertile window about ${show(s.fertileFrom)} to ${show(s.fertileTo)}. Calendar estimates cannot confirm ovulation and must not be used as contraception.`));
      out.push(card('Your pattern', `Regularity: ${s.regularity}.` + (s.shortest ? ` Recorded cycles: ${s.shortest} to ${s.longest} days.` : ' Record at least two period starts to see cycle lengths.') +
        (s.periodLength ? ` Period duration: about ${s.periodLength} days, from ${s.periodBasis}.` : '')));
    } else out.push(card('No period date yet', 'Record a start date below to begin.', 'hero'));

    const recent = (await DB.all('DailyLogs')).filter(Symptoms.has).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3)
      .map(l => `${show(l.date)}: ${Symptoms.text(l)}`).join('; ');

    const due = Notify.upcoming(await DB.all('Reminders'), s, new Date()).slice(0, 3)
      .map(x => `${x.r.title}: ${x.at.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`).join('; ');

    if (s?.suspects.length) out.unshift(Tracking.gapCard(s.suspects[0], () => fill(box, profile)));

    // Quick logging
    const log = card('Period status', s?.open ? 'Your period is recorded as ongoing.' : 'No ongoing period recorded.');
    const act = (text, fn) => {
      const b = el('button', { className: 'btn', textContent: text });
      b.onclick = async () => {
        b.disabled = true;
        try { await fn(); await fill(box, profile); }
        catch { log.querySelector('p').textContent = 'Could not save. Check the date. Add older periods in the Log tab.'; b.disabled = false; }
      };
      return b;
    };
    const confirmed = (text, fn) => {
      const b = act(text, fn), run = b.onclick;
      b.onclick = () => { if (b.dataset.armed) return run(); b.dataset.armed = 1; b.textContent = 'Tap again to remove'; };
      return b;
    };
    const date = el('input', { type: 'date', max: today, value: today });
    const picked = () => { if (!date.value || date.value > today) throw new Error('date'); return date.value; };
    const latest = records.map(r => r.startDate).sort().pop();
    if (s?.open) {
      log.append(el('label', {}, 'Last day of this period', date), act('Save end date', () => {
        if (Tracking.validate(records, { ...s.record, endDate: picked() }, today)) throw new Error('date');
        return DB.put('PeriodRecords', { ...s.record, endDate: picked() });
      }), confirmed('Remove this start', () => DB.remove('PeriodRecords', s.record.id)));
    } else {
      log.append(el('label', {}, 'First day of your period', date), act('Save start date', () => {
        const next = { id: DB.newId(), startDate: picked(), endDate: null };
        if ((latest && picked() < latest) || Tracking.validate(records, next, today)) throw new Error('invalid');
        return DB.put('PeriodRecords', next);
      }));
      if (s?.record && !s.record.endDate) {
        const last = el('input', { type: 'date', min: s.record.startDate, max: Calc.add(s.record.startDate, 14) });
        log.append(el('p', { textContent: `The period that started ${show(s.record.startDate)} has no end date.` }), el('label', {}, 'Last day of this period', last),
          act('Save end date', () => {
            const done = { ...s.record, endDate: last.value };
            if (!last.value || Tracking.validate(records, done, today)) throw new Error('date');
            return DB.put('PeriodRecords', done);
          }));
      }
      if (s?.record?.endDate && Calc.diff(s.record.startDate, today) < 15) log.append(act('Reopen last period', () => DB.put('PeriodRecords', { ...s.record, endDate: null })));
    }
    out.push(log,
      card('Recent symptoms', recent || 'No symptoms logged yet.'),
      card('Upcoming reminders', due || 'None set. Add them in Settings.'),
      card('Wellness note', 'Seek medical advice for very heavy bleeding, severe pain, or a marked change in your usual pattern. More in Settings, Health education.'),
      el('p', { textContent: 'Estimates are not contraception or medical advice.' }));
    if (profile.nickname) out.unshift(el('h2', { textContent: `Hello, ${profile.nickname}` }));
    box.replaceChildren(...out);
  };
  const render = profile => {
    const box = el('div', {}, 'Loading…');
    fill(box, profile).catch(() => box.replaceChildren(card('Could not load your records', 'Close and reopen the app.', 'error')));
    return box;
  };
  return { render };
})();
