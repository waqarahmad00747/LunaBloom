const card = (title, text, extra = '') => {
  const s = document.createElement('section'); s.className = 'card ' + extra;
  const h = document.createElement('h2'), p = document.createElement('p');
  h.textContent = title; p.textContent = text; s.append(h, p); return s;
};
const DISCLAIMER = 'LunaBloom is a personal menstrual cycle tracking and wellness application. It is not a medical diagnostic tool. Menstrual cycle, fertile window, and ovulation predictions are estimates and should not be used as a method of contraception or as a substitute for professional medical advice.';

let profile;
Nav.register('home', '☾', () => Dashboard.render(profile || {}));
Nav.register('calendar', '▦', () => Cal.render(profile || {}));
Nav.register('log', '＋', () => {
  const tabs = document.createElement('div'), body = document.createElement('div');
  const views = { Period: () => Tracking.render(profile || {}), Symptoms: () => Symptoms.render(), Mood: () => Mood.render() };
  for (const [name, view] of Object.entries(views)) {
    const b = document.createElement('button'); b.className = 'tab'; b.textContent = name;
    b.onclick = () => { for (const t of tabs.children) t.setAttribute('aria-pressed', t === b); body.replaceChildren(view()); };
    tabs.append(b);
  }
  tabs.firstChild.click();
  return [tabs, body];
});
Nav.register('insights', '◔', () => Insights.render());
Nav.register('settings', '⚙', () => Settings.render({ profile: () => profile, reload: async () => { profile = await Profile.get(); } }));

// The second click of a double-click must not save twice or confirm a deletion
document.addEventListener('click', e => { if (e.detail > 1 && e.target.closest?.('button.btn')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
// An app left open overnight must not keep showing yesterday
let shownDay = new Date().toDateString();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || new Date().toDateString() === shownDay) return;
  shownDay = new Date().toDateString();
  if (document.querySelector('#nav button')) dispatchEvent(new HashChangeEvent('hashchange'));
});
const resync = () => Notify.sync().catch(console.warn);
addEventListener('hashchange', resync);
document.addEventListener('visibilitychange', resync);

(async () => {
  let failed = false;
  try { await Settings.load(); } catch { failed = true; }
  // Nothing personal is drawn until the PIN check passes; if it cannot run, the app stays closed
  if (!failed) try { await Security.gate(); }
  catch { document.getElementById('view').replaceChildren(card('Could not check the app lock', 'Close and reopen the app.', 'error')); return; }
  try { profile = await Profile.get(); } catch { failed = true; }
  if (!profile && !failed) Profile.welcome(document.getElementById('view'), async () => {
    profile = await Profile.get(); history.replaceState(null, '', '#home'); Nav.start();
  });
  else Nav.start();
  resync();
  AutosaveButton.mount();
  LunaBackup.start().catch(console.warn);
  if (failed) document.getElementById('view').prepend(card('Storage unavailable', 'Close and reopen the app. Do not clear app data, as that erases records.', 'error'));
  if ('serviceWorker' in navigator && !window.Capacitor?.isNativePlatform()) navigator.serviceWorker.register('service-worker.js').catch(console.warn);
})();
