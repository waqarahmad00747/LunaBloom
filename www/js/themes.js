/*!
 * themes.js — reusable theme system: 8 ready themes (Ocean auto light/dark, Sunset, Emerald, Royal,
 * and 4 high-contrast themes: Yellow, Cyan, Lime, Magenta), a theme-picker popup, a ready-made icon
 * button, and saved choice. No dependencies, offline, works in browsers and Android WebView/Capacitor.
 * Every colour pair was checked against WCAG AA (readable text, nothing faded).
 *
 * SETUP (put it in <head>, before your CSS, so there is no colour flash on load):
 *   <script src="themes.js"></script>
 *   <script>Themes.init({ onChange: key => console.log('theme', key) });</script>
 *
 * PUT THE BUTTON ANYWHERE (e.g. your header):
 *   document.querySelector('header').appendChild(Themes.button());
 *   // or your own button:  <button onclick="Themes.open()">Theme</button>
 *
 * STYLE YOUR APP WITH THESE CSS VARIABLES (they change with the theme):
 *   --bg  page background       --card  cards/panels        --tx  main text
 *   --mu  secondary text        --ink   links/accent        --soft  tinted panels/chips
 *   --bd  borders               --red / --grn  negative / positive text
 *   --grad  brand gradient (header, primary buttons)        --on   text ON --grad (always readable)
 *   --sun  highlight colour     --acc   accent text on the header   --sh  card shadow
 *   --gl   "r,g,b" glow colour, use as rgba(var(--gl),.3)
 *   Example:  body{background:var(--bg);color:var(--tx)}
 *             .card{background:var(--card);border:1px solid var(--bd);box-shadow:var(--sh)}
 *             .btn{background:var(--grad);color:var(--on)}   a{color:var(--ink)}
 *
 * API: Themes.set(key) · Themes.get() · Themes.list() · Themes.open() · Themes.close()
 *      Themes.button() · Themes.add(key,{name,swatch,vars}) to add your own theme.
 */
(function (root) {
  'use strict';
  var doc = root.document, de = doc.documentElement, storageKey = 'app_theme', onChange = null;
  var BASE = ':root{--bg:#eef2f8;--card:#fff;--tx:#18223a;--mu:#566179;--ink:#3447c4;--sun:#f5a524;--soft:#eef1fe;--bd:#e3e7f0;--red:#c42b43;--grn:#0a7a52;--sh:0 1px 2px rgba(24,34,58,.05),0 10px 28px rgba(24,34,58,.07);--grad:linear-gradient(135deg,#3447c4,#0a7b92);--gl:52,71,196;--on:#fff;color-scheme:light;--acc:#ffe27a}\n@media(prefers-color-scheme:dark){:root{--bg:#0d1220;--card:#151c30;--tx:#e9edf7;--mu:#97a2bd;--ink:#8b9bff;--sun:#fbbf4a;--soft:#1e2741;--bd:#252e47;--red:#ff6b7d;--grn:#3fd59a;--sh:0 10px 28px rgba(0,0,0,.35);--grad:linear-gradient(135deg,#5566f0,#0b7a90);--gl:85,102,240;--on:#fff;color-scheme:dark;--acc:#ffe27a}}\n';
  var THEMES = {
    auto: { name: 'Ocean \u00b7 Auto (follows light/dark)', swatch: "linear-gradient(135deg,#3447c4,#0a7b92)", vars: null },
    sunset: { name: "Sunset", swatch: "linear-gradient(135deg,#cf4318,#c22a63)",
      vars: "--bg:#fff4ee;--card:#fff;--tx:#2a1a14;--mu:#6f5249;--ink:#c2371f;--sun:#ffd166;--soft:#ffe9df;--bd:#f2dfd5;--red:#b8243a;--grn:#0d7a4c;--grad:linear-gradient(135deg,#cf4318,#c22a63);--gl:207,67,24;--on:#fff;--sh:0 10px 28px rgba(80,30,20,.08);color-scheme:light;--acc:#ffe08a" },
    emerald: { name: "Emerald", swatch: "linear-gradient(135deg,#0b7a52,#0a6f86)",
      vars: "--bg:#ecf7f2;--card:#fff;--tx:#10261d;--mu:#4a6657;--ink:#0b7a52;--sun:#ffd166;--soft:#dff3ea;--bd:#d4eadf;--red:#c42f48;--grn:#0b7a52;--grad:linear-gradient(135deg,#0b7a52,#0a6f86);--gl:11,122,82;--on:#fff;--sh:0 10px 28px rgba(10,50,35,.08);color-scheme:light;--acc:#ffe08a" },
    royal: { name: "Royal", swatch: "linear-gradient(135deg,#7c3aed,#db2777)",
      vars: "--bg:#f4f0fd;--card:#fff;--tx:#1e1838;--mu:#5f5880;--ink:#7c3aed;--sun:#fcd34d;--soft:#efe8fe;--bd:#e4dcf5;--red:#dc2650;--grn:#0a7a52;--grad:linear-gradient(135deg,#7c3aed,#db2777);--gl:124,58,237;--on:#fff;--sh:0 10px 28px rgba(40,20,80,.09);color-scheme:light;--acc:#ffe27a" },
    contrast: { name: "Contrast Yellow", swatch: "linear-gradient(135deg,#000 50%,#ffd400 50%)",
      vars: "--bg:#000;--card:#0a0a0a;--tx:#fff;--mu:#e6e6e6;--ink:#ffd400;--sun:#ffd400;--acc:#000;--soft:#1e1e1e;--bd:#8f8f8f;--red:#ff7070;--grn:#5cff95;--grad:linear-gradient(#ffd400,#ffd400);--gl:255,212,0;--on:#000;--sh:none;color-scheme:dark" },
    "contrast-cyan": { name: "Contrast Cyan", swatch: "linear-gradient(135deg,#000 50%,#00e5ff 50%)",
      vars: "--bg:#000;--card:#0a0a0a;--tx:#fff;--mu:#e6e6e6;--ink:#00e5ff;--sun:#00e5ff;--acc:#000;--soft:#1e1e1e;--bd:#8f8f8f;--red:#ff7070;--grn:#5cff95;--grad:linear-gradient(#00e5ff,#00e5ff);--gl:0,229,255;--on:#000;--sh:none;color-scheme:dark" },
    "contrast-lime": { name: "Contrast Lime", swatch: "linear-gradient(135deg,#000 50%,#a6ff00 50%)",
      vars: "--bg:#000;--card:#0a0a0a;--tx:#fff;--mu:#e6e6e6;--ink:#a6ff00;--sun:#a6ff00;--acc:#000;--soft:#1e1e1e;--bd:#8f8f8f;--red:#ff7070;--grn:#5cff95;--grad:linear-gradient(#a6ff00,#a6ff00);--gl:166,255,0;--on:#000;--sh:none;color-scheme:dark" },
    "contrast-magenta": { name: "Contrast Magenta", swatch: "linear-gradient(135deg,#000 50%,#ff5ce1 50%)",
      vars: "--bg:#000;--card:#0a0a0a;--tx:#fff;--mu:#e6e6e6;--ink:#ff5ce1;--sun:#ff5ce1;--acc:#000;--soft:#1e1e1e;--bd:#8f8f8f;--red:#ff7070;--grn:#5cff95;--grad:linear-gradient(#ff5ce1,#ff5ce1);--gl:255,92,225;--on:#000;--sh:none;color-scheme:dark" }
  };
  function css() {
    var out = BASE;
    Object.keys(THEMES).forEach(function (k) { if (THEMES[k].vars) out += 'html[data-theme="' + k + '"]{' + THEMES[k].vars + '}\n'; });
    out += '.th-btn{width:34px;height:34px;border-radius:50%;border:1px solid currentColor;background:rgba(255,255,255,.12);color:inherit;display:inline-grid;place-items:center;cursor:pointer;padding:0;flex-shrink:0}.th-btn svg{width:18px;height:18px}'
      + '.th-ov{position:fixed;inset:0;background:rgba(10,15,30,.5);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;z-index:99999;padding:20px}'
      + '.th-box{background:var(--card,#fff);color:var(--tx,#18223a);border-radius:20px;padding:20px;max-width:400px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.3);font:15px/1.4 system-ui,sans-serif}'
      + '.th-box b{font-size:1.05rem}.th-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:12px;max-height:60vh;overflow-y:auto}'
      + '.th-grid button{display:flex;align-items:center;gap:10px;padding:10px;border-radius:14px;border:2px solid var(--bd,#e3e7f0);background:var(--card,#fff);color:var(--tx,#18223a);font:700 .86rem system-ui,sans-serif;cursor:pointer;text-align:left}'
      + '.th-grid button.on{border-color:var(--ink,#3447c4);box-shadow:0 0 0 3px rgba(var(--gl,52,71,196),.18)}'
      + '.th-grid i{width:30px;height:30px;border-radius:50%;flex-shrink:0;border:1px solid rgba(128,128,128,.35)}';
    return out;
  }
  var styleEl;
  function inject() { if (!styleEl) { styleEl = doc.createElement('style'); styleEl.id = 'themes-css'; (doc.head || de).appendChild(styleEl); } styleEl.textContent = css(); }
  function saved() { try { var k = root.localStorage.getItem(storageKey); return k && THEMES[k] ? k : 'auto'; } catch (e) { return 'auto'; } }
  function apply(k) { if (k === 'auto' || !THEMES[k]) de.removeAttribute('data-theme'); else de.setAttribute('data-theme', k); }
  function get() { return saved(); }
  function set(k) {
    if (!THEMES[k]) k = 'auto'; apply(k);
    try { root.localStorage.setItem(storageKey, k); } catch (e) {}
    if (onChange) onChange(k);
  }
  var ov = null;
  function close() { if (ov) { ov.remove(); ov = null; doc.removeEventListener('keydown', esc); } }
  function esc(e) { if (e.key === 'Escape') close(); }
  function open() {
    close(); var cur = get();
    ov = doc.createElement('div'); ov.className = 'th-ov';
    ov.innerHTML = '<div class="th-box"><b>Choose a theme</b><div class="th-grid"></div></div>';
    var g = ov.querySelector('.th-grid');
    Object.keys(THEMES).forEach(function (k) {
      var b = doc.createElement('button'); b.type = 'button'; if (k === cur) b.className = 'on';
      var i = doc.createElement('i'); i.style.background = THEMES[k].swatch; b.appendChild(i);
      b.appendChild(doc.createTextNode(THEMES[k].name));
      b.onclick = function () { set(k); close(); }; g.appendChild(b);
    });
    ov.onclick = function (e) { if (e.target === ov) close(); };
    doc.addEventListener('keydown', esc); doc.body.appendChild(ov);
  }
  function button() {
    var b = doc.createElement('button'); b.type = 'button'; b.className = 'th-btn'; b.title = 'Change theme'; b.setAttribute('aria-label', 'Change theme');
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-2.2a1.8 1.8 0 0 0-1.3 3.1A1.8 1.8 0 0 1 12 22z"/><circle cx="7.5" cy="10.5" r="1.2" fill="currentColor"/><circle cx="11" cy="6.8" r="1.2" fill="currentColor"/><circle cx="16" cy="8" r="1.2" fill="currentColor"/></svg>';
    b.onclick = open; return b;
  }
  function add(key, def) { THEMES[key] = { name: def.name || key, swatch: def.swatch || '#888', vars: def.vars }; inject(); }
  function init(o) { o = o || {}; if (o.storageKey) storageKey = o.storageKey; onChange = o.onChange || null; apply(saved()); }

  inject(); apply(saved());   // runs immediately at load: no flash of the wrong theme
  root.Themes = { init: init, set: set, get: get, list: function () { return Object.keys(THEMES); }, open: open, close: close, button: button, add: add };
})(window);
