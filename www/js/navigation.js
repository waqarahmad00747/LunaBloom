const Nav = (() => {
  const routes = {};
  const ICONS = { home: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z', calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
    log: 'M12 5v14M5 12h14', insights: 'M5 20v-7M12 20V4M19 20v-10', settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4' };
  const $ = id => document.getElementById(id);
  const register = (name, icon, render) => { routes[name] = { icon, render }; };
  const show = () => {
    const name = routes[location.hash.slice(1)] ? location.hash.slice(1) : 'home';
    $('view').setAttribute('aria-label', I18n.t(name));
    document.documentElement.scrollTop = 0; // each tab opens with the header in view
    $('view').replaceChildren(...[].concat(routes[name].render()));
    for (const b of $('nav').children) b.toggleAttribute('aria-current', false), b.dataset.r === name && b.setAttribute('aria-current', 'page');
  };
  const start = () => {
    $('nav').replaceChildren(...Object.entries(routes).map(([name, r]) => {
      const b = document.createElement('button'), i = document.createElement('span');
      i.innerHTML = `<svg viewBox="0 0 24 24"><path d="${ICONS[name]}"/></svg>`; i.setAttribute('aria-hidden', 'true');
      b.append(i, I18n.t(name)); b.dataset.r = name;
      b.onclick = () => { location.hash = name; };
      return b;
    }));
    addEventListener('hashchange', show); show();
  };
  return { register, start };
})();
