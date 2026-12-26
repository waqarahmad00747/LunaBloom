// Connects LunaBloom's database to the reusable backup tab (backup-tab.js)
const LunaBackup = (() => {
  const C = typeof Calc !== 'undefined' ? Calc : require('./calculations.js');
  const STORES = ['UserProfile', 'Settings', 'Symptoms', 'PeriodRecords', 'DailyLogs', 'MoodRecords', 'Reminders'];
  const isDate = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
  const str = v => typeof v === 'string' && v !== '';
  const valid = {
    UserProfile: x => x.id === 'me' && (x.lastPeriodStart == null || isDate(x.lastPeriodStart)),
    Settings: x => str(x.key),
    Symptoms: x => str(x.id) && str(x.name),
    PeriodRecords: x => str(x.id) && isDate(x.startDate) && (x.endDate == null || (isDate(x.endDate) && x.endDate >= x.startDate && C.diff(x.startDate, x.endDate) <= 14)),
    DailyLogs: x => isDate(x.date) && x.id === x.date && Object.values(x.symptoms || {}).every(v => [1, 2, 3].includes(v)),
    MoodRecords: x => str(x.id) && isDate(x.date) && str(x.time) && Array.isArray(x.moods),
    Reminders: x => str(x.id) && str(x.title) && Number.isInteger(x.nid) && /^\d\d:\d\d$/.test(x.time)
  };
  const validate = d => d.app === 'LunaBloom' && d.format === 2 && STORES.every(s => Array.isArray(d.stores?.[s]) && d.stores[s].every(x => x && valid[s](x)));
  const keep = x => x.key !== 'lock'; // the PIN stays on this device
  const restoreOps = (current, incoming) => [
    ...STORES.flatMap(store => current[store].filter(keep).map(x => ({ store, remove: store === 'Settings' ? x.key : x.id }))),
    ...STORES.flatMap(store => incoming[store].filter(keep).map(put => ({ store, put })))
  ];
  let data, holder, timer, warned = '';
  const snapshot = async () => {
    const stores = {};
    for (const s of STORES) stores[s] = (await DB.all(s)).filter(keep);
    data = { app: 'LunaBloom', format: 2, stores };
  };
  const setData = async incoming => {
    try {
      const current = {};
      for (const s of STORES) current[s] = await DB.all(s);
      await DB.bulk(restoreOps(current, incoming.stores));
      clearTimeout(timer); await snapshot(); await Backup.changed();
      location.reload();
    } catch (e) { alertCard('Restore failed. Nothing was changed.'); throw e; }
  };
  const alertCard = text => {
    const p = Object.assign(document.createElement('p'), { className: 'toast', textContent: text, role: 'alert' });
    document.body.append(p); setTimeout(() => p.remove(), 5000);
  };
  let ready;
  const start = () => (ready ||= (async () => {
    await snapshot();
    // Never let an app with no profile overwrite an existing autosave file
    if (!data.stores.UserProfile.length) localStorage.setItem('bk_auto_LunaBloom', '0');
    holder = document.createElement('div');
    Backup.init({ mount: holder, name: 'LunaBloom', getData: () => data, setData, validate,
      onStatus: s => { if (typeof AutosaveButton !== 'undefined') AutosaveButton.show(s); if (s.error && s.error !== warned) alertCard(s.error + '. Open Settings, Backup and restore.'); warned = s.error; } });
    document.addEventListener('visibilitychange', () => {
      if (timer && document.visibilityState === 'hidden') { clearTimeout(timer); timer = null; snapshot().then(() => Backup.changed()).catch(console.warn); }
    });
    DB.onChange(stores => {
      if (!stores.some(s => STORES.includes(s))) return;
      clearTimeout(timer); timer = setTimeout(() => { timer = null; snapshot().then(() => Backup.changed()).catch(console.warn); }, 300);
    });
  })());
  const render = () => {
    const box = document.createElement('div');
    start().then(() => box.append(holder), () => box.append(card('Backup is unavailable', 'Close and reopen the app.', 'error')));
    return box;
  };
  // Used by "Delete all data": stop autosave first so empty data is never written over a backup
  const clear = async () => {
    clearTimeout(timer); DB.onChange(null);
    const hadAuto = localStorage.getItem('bk_auto_LunaBloom') === '1';
    localStorage.removeItem('bk_auto_LunaBloom'); localStorage.removeItem('luna_last_autosave'); indexedDB.deleteDatabase('bk_LunaBloom');
    if (hadAuto && window.Capacitor?.isNativePlatform()) await window.Capacitor.Plugins.Filesystem.deleteFile({ path: 'LunaBloom/LunaBloom_backup.json', directory: 'DOCUMENTS' }).catch(() => {});
  };
  return { validate, restoreOps, start, render, clear };
})();
if (typeof module !== 'undefined') module.exports = LunaBackup;
