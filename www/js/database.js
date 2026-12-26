const DB = (() => {
  const NAME = 'lunabloom', VERSION = 1;
  // store: [keyPath, indexes]
  const V1 = {
    UserProfile: ['id'], Settings: ['key'], Symptoms: ['id'],
    PeriodRecords: ['id', { startDate: true }], DailyLogs: ['id', { date: true }],
    MoodRecords: ['id', { date: false }], Reminders: ['id'], BackupMetadata: ['id']
  };
  const migrations = { 1: db => {
    for (const [name, [keyPath, idx = {}]] of Object.entries(V1)) {
      const s = db.createObjectStore(name, { keyPath });
      for (const [f, unique] of Object.entries(idx)) s.createIndex(f, f, { unique });
    }
  } };
  let opening, listener;
  const changed = stores => listener?.(stores);
  const open = () => opening ||= new Promise((res, rej) => {
    const r = indexedDB.open(NAME, VERSION);
    r.onupgradeneeded = e => { for (let v = e.oldVersion + 1; v <= VERSION; v++) migrations[v](r.result); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opening = null; }; res(r.result); };
    r.onerror = () => { opening = null; rej(r.error); };
  });
  const run = async (store, mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode), q = fn(t.objectStore(store));
      t.oncomplete = () => { if (mode === 'readwrite') changed([store]); res(q.result); };
      t.onabort = () => rej(t.error || q.error);
    });
  };
  return {
    onChange: fn => { listener = fn; },
    VERSION, open, stores: Object.keys(V1),
    get: (s, k) => run(s, 'readonly', o => o.get(k)),
    all: s => run(s, 'readonly', o => o.getAll()),
    put: async (s, v) => {
      const key = V1[s][0];
      if (!v || typeof v[key] !== 'string' || !v[key]) throw new TypeError(`${s} needs a text "${key}"`);
      return run(s, 'readwrite', o => o.put(v));
    },
    remove: (s, k) => run(s, 'readwrite', o => o.delete(k)),
    // All changes succeed together or none are kept
    bulk: async ops => {
      if (!ops.length) return;
      const db = await open();
      return new Promise((res, rej) => {
        const t = db.transaction([...new Set(ops.map(o => o.store))], 'readwrite');
        t.oncomplete = () => { changed(ops.map(o => o.store)); res(); }; t.onabort = () => rej(t.error);
        try { for (const o of ops) o.put ? t.objectStore(o.store).put(o.put) : t.objectStore(o.store).delete(o.remove); }
        catch (e) { t.abort(); rej(e); }
      });
    },
    newId: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  };
})();
