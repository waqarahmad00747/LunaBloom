// Title Case for every heading, button, field label and option, e.g. "Backup & Restore".
// Sentences, the app name and anything typed into a field are left alone.
const Labels = (() => {
  const MINOR = /^(a|an|at|by|for|from|in|of|on|or|the|to|with)$/i;
  const title = text => text.replace(/ and /g, ' & ').replace(/[\p{L}\p{N}_’']+/gu, (w, i) =>
    i > 0 && MINOR.test(w) && !/[?.:]\s*$/.test(text.slice(0, i)) ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1));
  const fix = node => {
    const parent = node.parentElement;
    if (!parent || parent.closest('textarea, #app-name') || !parent.closest('h2, h3, label, button, summary, option')) return;
    const next = title(node.data);
    if (next !== node.data) node.data = next;
  };
  const walk = root => {
    if (root.nodeType === 3) return fix(root);
    const texts = document.createTreeWalker(root, 4);
    while (texts.nextNode()) fix(texts.currentNode);
  };
  new MutationObserver(list => list.forEach(m => m.type === 'characterData' ? fix(m.target) : m.addedNodes.forEach(walk)))
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  walk(document.body);
  return { title };
})();
