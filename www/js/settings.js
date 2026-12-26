const Settings = (() => {
  const VERSION = '0.27.0';
  const prefs = { textSize: 'normal' };
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const apply = () => { document.documentElement.dataset.size = prefs.textSize; };
  // One press moves to the next theme; the name shows briefly so the change is clear
  const nextTheme = () => {
    const keys = Themes.list(), key = keys[(keys.indexOf(Themes.get()) + 1) % keys.length];
    Themes.set(key);
    document.querySelector('.theme-name')?.remove();
    const names = { auto: 'Ocean (auto)', contrast: 'Contrast Yellow' };
    const note = el('p', { className: 'toast theme-name', role: 'status', textContent: 'Theme: ' + (names[key] || key.replace('contrast-', 'contrast ').replace(/^./, c => c.toUpperCase())) });
    document.body.append(note); setTimeout(() => note.remove(), 1600);
  };
  // themes.js draws the colors; the choice is also kept in the database so backups include it
  const load = async () => {
    await Brand.load();
    prefs.textSize = (await DB.get('Settings', 'textSize'))?.value || prefs.textSize; apply();
    const theme = (await DB.get('Settings', 'theme'))?.value;
    Themes.init({ onChange: key => DB.put('Settings', { key: 'theme', value: key }).catch(console.warn) });
    if (Themes.list().includes(theme) && theme !== Themes.get()) Themes.set(theme);
    if (!document.querySelector('header .th-btn')) {
      const button = Themes.button(); button.onclick = nextTheme; document.querySelector('header').append(button);
    }
  };
  const FAQ = [
    ['How are dates estimated?', 'From the gaps between your last recorded period starts, or the cycle length you entered. They are estimates, not contraception or medical advice.'],
    ['Why is there no prediction?', 'Add a period start date and either a usual cycle length or a second recorded start.'],
    ['How do I add an older period?', 'Open Log, then Period, and use Add a period.'],
    ['Why did a reminder not ring?', 'Reminders ring only in the Android app. Check notification permission and battery restrictions.'],
    ['I forgot my PIN.', 'A forgotten PIN can only be cleared by erasing all data. Backup files have no password.'],
    ['How do I start completely fresh?', 'Open Privacy and security, then Delete all data.']
  ];
  const appearance = () => {
    const msg = el('p', { role: 'status' });
    const choose = (label, key, options) => {
      const s = el('select', {}, ...options.map(([v, t]) => el('option', { value: v, textContent: t })));
      s.value = prefs[key];
      s.onchange = () => { prefs[key] = s.value; apply(); DB.put('Settings', { key, value: s.value }).then(() => { msg.textContent = 'Saved.'; }, () => { msg.textContent = 'Could not save this choice.'; }); };
      return el('label', {}, label, s);
    };
    return el('section', { className: 'card' }, el('button', { type: 'button', className: 'btn', textContent: 'Change theme', onclick: nextTheme }),
      choose('Text size', 'textSize', [['normal', 'Normal'], ['large', 'Large'], ['larger', 'Larger']]), msg);
  };
  const reset = () => {
    const text = el('p', { textContent: 'Returns theme and text size to defaults and clears the reminder change history. Records, profile, reminders and PIN are kept.' });
    const b = el('button', { className: 'btn', textContent: 'Reset preferences' });
    b.onclick = () => {
      if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Tap again to reset'; return; }
      DB.bulk(['theme', 'textSize', 'reminderHistory'].map(k => ({ store: 'Settings', remove: k }))).then(() => {
        prefs.textSize = 'normal'; apply(); Themes.set('auto'); text.textContent = 'Preferences reset.'; b.remove();
      }, () => { text.textContent = 'Could not reset.'; });
    };
    return el('section', { className: 'card' }, text, b);
  };
  const render = app => {
    const box = el('div');
    const profile = () => {
      const holder = el('div');
      holder.append(Profile.form(app.profile(), async () => { await app.reload(); holder.replaceChildren(card('Profile saved', 'Your changes are stored on this device.')); }));
      return holder;
    };
    const screens = {
      profile, appearance, reminders: () => Notify.render(), security: () => Security.render(), backup: () => LunaBackup.render(),
      learn: () => Education.render(),
      help: () => el('section', { className: 'card' }, ...FAQ.map(([q, a]) => el('details', {}, el('summary', { textContent: q }), el('p', { textContent: a })))),
      about: () => el('div', {}, card(Brand.name(), `Version ${VERSION}. Your cycle. Your wellness. Your way.`), card('Medical disclaimer', DISCLAIMER)),
      reset
    };
    const menu = () => box.replaceChildren(el('nav', { className: 'menu' }, ...Object.keys(screens).map(key => {
      const b = el('button', { type: 'button', textContent: I18n.t(key).replace('LunaBloom', Brand.name()) });
      b.onclick = () => {
        const back = el('button', { type: 'button', className: 'tab', textContent: '‹ ' + I18n.t('back') });
        back.onclick = menu;
        box.replaceChildren(back, el('h2', { textContent: I18n.t(key).replace('LunaBloom', Brand.name()) }), screens[key]());
      };
      return b;
    })));
    menu();
    return box;
  };
  return { load, render };
})();
