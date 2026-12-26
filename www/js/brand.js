// The app name shown in the header and footer; the person can change it
const Brand = (() => {
  const DEFAULT = 'LunaBloom';
  let current = DEFAULT;
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const show = () => {
    document.title = current;
    const title = document.getElementById('app-name'); if (title) title.textContent = current;
    const owner = document.getElementById('foot-name'); if (owner) owner.textContent = current;
  };
  const open = () => {
    if (document.querySelector('.brand-ov')) return;
    const input = el('input', { maxLength: 30, value: current }), msg = el('p', { role: 'alert' });
    const close = () => { box.remove(); document.getElementById('app-name').focus(); };
    const save = async () => {
      const value = input.value.trim() || DEFAULT;
      try { await DB.put('Settings', { key: 'appName', value }); } catch { msg.textContent = 'Could not save the name.'; return; }
      current = value; show(); close();
      if (typeof Notify !== 'undefined') Notify.sync().catch(console.warn);
    };
    input.onkeydown = e => { if (e.key === 'Enter') save(); };
    const box = el('div', { className: 'brand-ov', onkeydown: e => { if (e.key === 'Escape') close(); }, onclick: e => { if (e.target === box) close(); } },
      el('section', { className: 'card', role: 'dialog', ariaLabel: 'Change app name' }, el('h2', { textContent: 'Change app name' }),
        el('label', {}, 'App name', input), el('p', { textContent: 'Leave blank to go back to LunaBloom.' }), msg,
        el('button', { type: 'button', className: 'btn', textContent: 'Save name', onclick: save }),
        el('button', { type: 'button', className: 'tab', textContent: 'Cancel', onclick: close })));
    document.body.append(box); input.focus(); input.select();
  };
  const load = async () => {
    current = (await DB.get('Settings', 'appName'))?.value || DEFAULT; show();
  };
  document.getElementById('app-name').onclick = open;
  return { name: () => current, load };
})();
