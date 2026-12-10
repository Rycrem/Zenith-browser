'use strict';

// Ctrl+Entrée : la commande (adresse, recherche…) s'ouvre dans un nouvel onglet.
let newTabNext = false;
let cycle = null; // propositions de Tab en cours de défilement

// La liste des propositions, celle choisie surlignée de la couleur du thème.
function renderCycle() {
  cycle.line.replaceChildren('  ', ...cycle.options.flatMap((o, i) => [i ? '   ' : '', h('span', { class: i === cycle.i ? 'tab-sel' : '' }, o)]));
}
cols.forEach((c, i) => {
  c.form.addEventListener('submit', (e) => {
    e.preventDefault();
    const newTab = newTabNext && !awaiting;
    newTabNext = false;
    const line = c.input.value;
    setInput(c.input, '');
    if (line.trim() && !awaiting && !SECRET.test(line) && cmdHistory[cmdHistory.length - 1] !== line) {
      cmdHistory.push(line);
      if (cmdHistory.length > 300) cmdHistory.shift();
      persist('cmdHistory', cmdHistory);
    }
    histIndex = cmdHistory.length;
    run(line, { newTab });
  });
  // Un clic n'importe où dans le terminal place le curseur dans la ligne de commande, sauf sur
  // un bouton ou un lien, ou pour sélectionner du texte.
  c.el.addEventListener('click', (e) => {
    if (e.button !== 0 || String(getSelection()) || e.target.closest('a, button, textarea, input')) return;
    c.input.focus();
  });
  // Écrire sous un écran le rend actif.
  c.input.addEventListener('focus', () => state && state.activePane !== i && state.panes[i] && api.pane(i));
  // Un collage sur plusieurs lignes reste une seule commande.
  c.input.addEventListener('input', () => {
    if (/[\r\n]/.test(c.input.value)) {
      const pos = c.input.selectionStart;
      c.input.value = c.input.value.replace(/\r?\n/g, ' ');
      c.input.setSelectionRange(pos, pos);
    }
    grow(c.input);
    predict(c);
  });
  c.input.addEventListener('keydown', async (e) => {
    const ta = c.input;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) newTabNext = true;
      c.form.requestSubmit();
    } else if ((e.key === 'c' || e.key === 'C') && e.ctrlKey && !e.shiftKey && ta.selectionStart === ta.selectionEnd) {
      // Ctrl+C sans sélection annule la saisie, comme dans un terminal.
      e.preventDefault();
      if (ta.value) print([{ t: `❯ ${masked(ta.value)}^C`, c: 'cmd' }]);
      setInput(ta, '');
      histIndex = cmdHistory.length;
    } else if (e.ctrlKey || e.altKey || e.metaKey) {
      // Les autres raccourcis (Ctrl+Tab, Alt+←…) restent ceux du navigateur.
    } else if ((e.key === 'ArrowRight' || e.key === 'End') && c.prediction && ta.selectionStart === ta.value.length) {
      // → (ou Fin) au bout de la ligne accepte la prédiction en gris.
      e.preventDefault();
      setInput(ta, c.prediction);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      histIndex = Math.max(0, Math.min(cmdHistory.length, histIndex + (e.key === 'ArrowUp' ? -1 : 1)));
      setInput(ta, cmdHistory[histIndex] || '');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      // Tab suivants (Maj+Tab : en arrière) : chaque proposition à son tour, comme dans un terminal.
      if (cycle && cycle.ta === ta && ta.value === cycle.shown) {
        const n = cycle.options.length;
        cycle.i = cycle.i < 0 ? (e.shiftKey ? n - 1 : 0) : (cycle.i + (e.shiftKey ? -1 : 1) + n) % n;
        const word = cycle.options[cycle.i];
        cycle.shown = cycle.base + word + (word.endsWith('/') ? '' : ' ');
        setInput(ta, cycle.shown);
        renderCycle();
        return;
      }
      const res = await api.complete(ta.value);
      setInput(ta, res.line);
      cycle = res.options.length ? { ta, base: res.base, options: res.options, i: -1, shown: res.line } : null;
      if (cycle) {
        print([{ t: '', c: 'dim' }]);
        cycle.line = term().lastElementChild;
        renderCycle();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setInput(ta, '');
      api.focusPage();
    }
  });
});

// Taper n'importe où dans l'interface renvoie au terminal, sauf s'il est caché : il ne se rouvre pas tout seul.
document.addEventListener('keydown', (e) => {
  if (isField(e.target) || e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1) return;
  if (app.classList.contains('term-hidden') && !autoHidden) return;
  if (autoHidden) showBar(false);
  activeCol().input.focus();
});

function setTerminalHidden(hidden) {
  resetAutoHide();
  animateLayout();
  app.classList.toggle('term-hidden', hidden);
  persist('termHidden', hidden);
  if (hidden) api.focusPage();
  else activeCol().input.focus();
  requestAnimationFrame(sendRects);
}

api.on('term:print', print);
// Popups de la barre du bas, au-dessus de leur bouton : ↓ (bord droit) ou ★ (bord gauche).
function openPanel(kind) {
  const b = $({ dl: '#dl-chip', dlnew: '#dl-chip', fav: '#fav-bar', audio: '#audio-chip', ext: '#ext-chip', apps: '#apps-chip' }[kind]);
  const r = b && b.getBoundingClientRect();
  api.panel(kind, r ? (kind === 'fav' ? r.left : r.right) : undefined);
}
// Ctrl+J, Ctrl+Maj+B et Ctrl+Maj+E.
api.on('ui:panel', openPanel);
api.on('term:clear', () => {
  term().replaceChildren();
  refreshOutput();
});
api.on('term:toggle', () => setTerminalHidden(!app.classList.contains('term-hidden')));
api.on('term:focus', (prefill, open) => {
  if (!open && app.classList.contains('term-hidden') && !autoHidden) return api.focusPage();
  if (autoHidden) showBar(false);
  else if (app.classList.contains('term-hidden')) setTerminalHidden(false);
  const ta = activeCol().input;
  if (prefill) setInput(ta, prefill);
  ta.focus();
});
