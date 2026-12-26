// Header button that switches autosave on or off and shows when it last saved
const AutosaveButton = (() => {
  const KEY = 'luna_last_autosave';
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const button = el('button', { type: 'button', className: 'save-btn' });
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 3v5h8V3M7 21v-7h10v7"/></svg>';
  const time = el('small', { role: 'status' });
  const box = el('div', { className: 'save-box' }, button, time);
  let seen = '';
  const label = () => {
    const at = Number(localStorage.getItem(KEY)); if (!at) return 'On';
    const d = new Date(at), clock = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return d.toDateString() === new Date().toDateString() ? clock : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${clock}`;
  };
  const show = ({ auto, error, last }) => {
    if (last && last !== seen) { seen = last; localStorage.setItem(KEY, Date.now()); }
    button.dataset.state = !auto ? 'off' : error ? 'error' : 'on';
    button.setAttribute('aria-pressed', auto);
    button.title = !auto ? 'Autosave is off. Tap to turn on.' : error ? `${error}. Tap to allow saving.` : 'Autosave is on. Tap to turn off.';
    button.setAttribute('aria-label', button.title);
    time.textContent = !auto ? 'Off' : error ? 'Failed' : label();
  };
  button.onclick = () => Backup.toggle();
  const mount = () => document.querySelector('header').insertBefore(box, document.querySelector('header .th-btn'));
  show({ auto: false });
  return { mount, show };
})();
