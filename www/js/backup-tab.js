/*!
 * backup-tab.js — reusable "Save & Backup" tab (browser + Capacitor Android)
 * Features: choose a folder + autosave on every change (.json), Download backup,
 *           Restore from backup, shared saveFile() helper (works for PDF/any file on Android).
 * No dependencies. Offline. Works in Chrome/Edge (folder picker) and inside a Capacitor APK.
 *
 * Android (Capacitor) needs:  npm i @capacitor/filesystem @capacitor/share  then  npx cap sync
 * (Android 10 and older: add WRITE_EXTERNAL_STORAGE with maxSdkVersion=29 — see README).
 *
 * USAGE
 *   <div id="backupTab"></div>
 *   <script src="backup-tab.js"></script>
 *   <script>
 *     Backup.init({
 *       mount:   '#backupTab',                 // where the tab content is drawn
 *       name:    'My App',                     // folder in Documents/ + file prefix (keep it fixed)
 *       getData: () => state,                  // return your JSON-serialisable data
 *       setData: d => { state = d; saveToLocal(); render(); },   // called after a restore
 *       validate: d => Array.isArray(d.items), // optional: return false to reject a bad file
 *       notify:  msg => myToast(msg),          // optional (built-in toast otherwise)
 *       onStatus: s => updateHeader(s)         // optional: {auto, error, last} for a header indicator
 *     });
 *     // call this after EVERY data change:
 *     Backup.changed();
 *     // any other file (PDF, CSV...): works on desktop and Android
 *     Backup.saveFile('report.pdf', binaryString, 'application/pdf');   // string chars = bytes
 *     Backup.saveFile('data.csv', csvText, 'text/csv');
 *   </script>
 */
(function (root) {
  'use strict';
  var CAP = !!(root.Capacitor && root.Capacitor.isNativePlatform && root.Capacitor.isNativePlatform());
  var FS = CAP && root.Capacitor.Plugins.Filesystem, SH = CAP && root.Capacitor.Plugins.Share;
  var cfg = null, dir = null, auto = false, err = '', last = '', el = null;
  var supported = function () { return CAP || ('showDirectoryPicker' in root); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var folder = function () { return (cfg.name.replace(/[\\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim() || 'App').slice(0, 40); };
  var fsafe = function () { return folder().replace(/\s+/g, '_'); };
  var FN = function () { return fsafe() + '_backup.json'; };
  var json = function () { return JSON.stringify(cfg.getData(), null, 2); };
  var q = function (k) { return el.querySelector('[data-bk=' + k + ']'); };

  /* ---------- tiny built-in dialog + toast (native alert/confirm are blocked in some WebViews) ---------- */
  function dialog(text, okLabel, cancelLabel) {
    return new Promise(function (res) {
      var o = document.createElement('div');
      o.style.cssText = 'position:fixed;inset:0;background:rgba(10,15,30,.5);display:flex;align-items:center;justify-content:center;z-index:99999;padding:20px';
      o.innerHTML = '<div style="background:var(--bk-card,#fff);color:var(--bk-tx,#18223a);border-radius:16px;padding:20px;max-width:380px;width:100%;font:15px/1.45 system-ui,sans-serif"><p style="margin:0 0 16px"></p><div style="display:flex;gap:8px;justify-content:flex-end"></div></div>';
      o.querySelector('p').textContent = text;
      var row = o.querySelector('div div');
      function btn(label, val, soft) {
        var b = document.createElement('button'); b.textContent = label; b.className = 'bk-btn' + (soft ? ' bk-soft' : '');
        b.onclick = function () { o.remove(); res(val); }; row.appendChild(b);
      }
      if (cancelLabel) btn(cancelLabel, false, true);
      btn(okLabel || 'OK', true);
      document.body.appendChild(o);
    });
  }
  var toastT;
  function notify(m) {
    if (cfg.notify) return cfg.notify(m);
    var t = document.getElementById('bk-toast');
    if (!t) { t = document.createElement('div'); t.id = 'bk-toast'; document.body.appendChild(t); }
    t.textContent = m; t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(function () { t.className = ''; }, 2800);
  }

  /* ---------- remembered folder handle (IndexedDB) ---------- */
  function idb(k, v) {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('bk_' + fsafe(), 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onerror = function () { rej(r.error); };
      r.onsuccess = function () {
        var st = r.result.transaction('kv', v === undefined ? 'readonly' : 'readwrite').objectStore('kv');
        var x = v === undefined ? st.get(k) : st.put(v, k);
        x.onsuccess = function () { res(x.result); }; x.onerror = function () { rej(x.error); };
      };
    });
  }

  /* ---------- autosave ---------- */
  function status() { if (cfg.onStatus) cfg.onStatus({ auto: auto, error: err, last: last }); }
  function writeAuto() {
    if (!auto) return Promise.resolve();
    var p;
    if (CAP) p = Promise.resolve(FS.requestPermissions && FS.requestPermissions()).then(function () { return FS.writeFile({ path: folder() + '/' + FN(), data: json(), directory: 'DOCUMENTS', encoding: 'utf8', recursive: true }); });
    else if (!dir) p = Promise.reject(new Error('choose a folder first'));
    else p = dir.queryPermission({ mode: 'readwrite' }).then(function (perm) {
      if (perm !== 'granted') throw new Error('permission needed');
      return dir.getFileHandle(FN(), { create: true });
    }).then(function (fh) { return fh.createWritable(); }).then(function (w) { return w.write(json()).then(function () { return w.close(); }); });
    return p.then(function () { last = new Date().toLocaleTimeString(); err = ''; })
      .catch(function (e) { err = 'Autosave failed: ' + e.message; })
      .then(function () { render(); });
  }
  function setAuto(v) { auto = v; try { localStorage.setItem('bk_auto_' + fsafe(), v ? '1' : '0'); } catch (e) {} if (v) writeAuto(); render(); }
  function exists() {
    var p = CAP ? FS.stat({ path: folder() + '/' + FN(), directory: 'DOCUMENTS' }) : dir.getFileHandle(FN());
    return p.then(function () { return true; }, function () { return false; });
  }
  function enableAuto() {
    return exists().then(function (yes) {
      return yes ? dialog('A backup file already exists here. Autosave will replace it with the data now in the app. To keep it, cancel and restore it first.', 'Replace', 'Cancel') : true;
    }).then(function (ok) { setAuto(ok); });
  }
  function pickFolder() {
    return root.showDirectoryPicker({ mode: 'readwrite' }).then(function (h) {
      dir = h; auto = false; idb('dir', h).catch(function () {}); return enableAuto();
    }).catch(function (e) { if (e.name !== 'AbortError') dialog('Could not use that folder: ' + e.message, 'OK'); });
  }
  function reconnect() {
    if (!dir) return;
    Promise.resolve(dir.requestPermission({ mode: 'readwrite' })).then(function (p) { if (p === 'granted') return writeAuto(); }).catch(function () {}).then(render);
  }
  /** Header button helper: toggles autosave, asking for a folder first if needed. */
  function toggle() {
    if (!supported()) return dialog('This browser can\u2019t autosave to a folder. Use Chrome/Edge on a computer or the Android app. You can still download backups.', 'OK');
    if (!CAP && !dir) return pickFolder();
    if (auto && err) return reconnect();
    if (auto) setAuto(false); else enableAuto();
  }

  /* ---------- save any file (desktop download / Android Documents + share sheet) ---------- */
  function saveFile(fn, content, mime) {
    var binary = mime === 'application/pdf' || /^(image|audio|video)\//.test(mime) || mime === 'application/octet-stream';
    if (CAP) {
      var data = btoa(binary ? content : unescape(encodeURIComponent(content)));
      return FS.writeFile({ path: folder() + '/' + fn, data: data, directory: 'DOCUMENTS', recursive: true })
        .then(function (r) { notify('Saved to Documents/' + folder() + '/' + fn); return r; })
        .catch(function () { return FS.writeFile({ path: fn, data: data, directory: 'CACHE' }); })
        .then(function (r) { return SH.share({ title: fn, url: r.uri, dialogTitle: 'Share ' + fn }).catch(function () {}); })
        .catch(function (e) { dialog('Could not save file: ' + e.message, 'OK'); });
    }
    var bytes = binary ? Uint8Array.from(content, function (c) { return c.charCodeAt(0); }) : content;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], { type: mime })); a.download = fn;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    notify('Downloaded ' + fn);
    return Promise.resolve();
  }

  function download() { saveFile(fsafe() + '_backup_' + new Date().toISOString().slice(0, 10) + '.json', json(), 'application/json'); }
  function restore(inp) {
    var f = inp.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      var d;
      try { d = JSON.parse(r.result); if (!d || typeof d !== 'object' || (cfg.validate && !cfg.validate(d))) throw 0; }
      catch (e) { dialog('This file is not a valid backup for this app.', 'OK'); inp.value = ''; return; }
      dialog('Replace ALL current data with this backup?', 'Restore', 'Cancel').then(function (ok) {
        if (ok) Promise.resolve(cfg.setData(d)).then(function () { notify('Backup restored'); }, function () {});
        inp.value = '';
      });
    };
    r.readAsText(f);
  }

  /* ---------- UI ---------- */
  function render() {
    if (!el) return;
    var area = q('area');
    area.innerHTML = CAP ? '<div class="bk-mu">Autosave file: Documents/' + esc(folder()) + '/' + esc(FN()) + '</div>'
      : !supported() ? '<div class="bk-mu">This browser can\u2019t save to a folder. Use Chrome or Edge on a computer, or the Android app. You can still download backups below.</div>'
      : '<div class="bk-row" style="justify-content:space-between"><div><b>' + (dir ? esc(dir.name) : 'No folder chosen') + '</b><div class="bk-mu">File: ' + esc(FN()) + '</div></div><button class="bk-btn bk-soft" data-bk="pick">' + (dir ? 'Change folder' : 'Choose folder') + '</button></div>'
        + (dir && err ? '<button class="bk-btn" style="margin-top:8px" data-bk="re">Allow saving to this folder</button>' : '');
    var pk = q('pick'), re = q('re');
    if (pk) pk.onclick = pickFolder; if (re) re.onclick = reconnect;
    var t = q('toggle'); t.checked = auto; t.disabled = !supported() || (!CAP && !dir);
    q('status').textContent = err || (auto ? (last ? 'Autosave is on. Last saved at ' + last + '.' : 'Autosave is on.') : 'Autosave is off.');
    status();
  }
  function injectCSS() {
    if (document.getElementById('bk-css')) return;
    var s = document.createElement('style'); s.id = 'bk-css';
    /* Map these variables to your own theme: --bk-ink --bk-card --bk-tx --bk-mu --bk-bd --bk-soft */
    s.textContent = '.bk-card{background:var(--bk-card,#fff);color:var(--bk-tx,#18223a);border:1px solid var(--bk-bd,#e3e7f0);border-radius:16px;padding:16px;margin-bottom:14px}'
      + '.bk-card h3{margin:0 0 12px;font-size:1.02rem}.bk-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}'
      + '.bk-mu{color:var(--bk-mu,#566179);font-size:.86rem;line-height:1.45}'
      + '.bk-btn{border:0;border-radius:12px;padding:12px 18px;background:var(--bk-ink,#3447c4);color:var(--bk-on,#fff);font:600 .95rem system-ui,sans-serif;cursor:pointer}'
      + '.bk-btn.bk-soft{background:var(--bk-soft,#eef1fe);color:var(--bk-ink,#3447c4)}'
      + '#bk-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#18223a;color:#fff;padding:11px 18px;border-radius:12px;font:600 .9rem system-ui,sans-serif;opacity:0;transition:opacity .3s;pointer-events:none;z-index:99999}#bk-toast.on{opacity:1}';
    document.head.appendChild(s);
  }

  function init(o) {
    cfg = o; injectCSS();
    el = typeof o.mount === 'string' ? document.querySelector(o.mount) : o.mount;
    el.innerHTML = '<div class="bk-card"><h3>Autosave to a folder</h3><div data-bk="area"></div>'
      + '<label class="bk-row" style="margin-top:12px"><input type="checkbox" data-bk="toggle"> Autosave on every change</label><div class="bk-mu" data-bk="status" style="margin-top:6px"></div></div>'
      + '<div class="bk-card"><h3>Backup file</h3><div class="bk-row"><button class="bk-btn" data-bk="dl">Download backup</button>'
      + '<label class="bk-btn bk-soft">Restore from backup<input type="file" accept=".json,application/json" hidden data-bk="file"></label></div>'
      + '<div class="bk-mu" style="margin-top:8px">Restoring replaces all current data with the data in the backup file.</div></div>';
    q('toggle').onchange = function () { if (this.checked) enableAuto(); else setAuto(false); };
    q('dl').onclick = download; q('file').onchange = function () { restore(this); };
    try { auto = localStorage.getItem('bk_auto_' + fsafe()) === '1'; } catch (e) {}
    render();
    if (CAP) { if (auto) writeAuto(); }
    else if ('showDirectoryPicker' in root) idb('dir').then(function (h) { dir = h || null; render(); if (dir && auto) writeAuto(); }).catch(function () {});
  }

  root.Backup = { init: init, changed: function () { return writeAuto(); }, saveFile: saveFile, toggle: toggle, download: download };
})(window);
