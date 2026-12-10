'use strict';

// ------------------------------------------------ barre de commande cachée après une recherche

// Après une commande qui charge une page (recherche, adresse…), la barre s'efface en fondu quand
// la page a fini de charger, ou au plus tard au bout du délai, puis sa ligne se replie et la page
// prend la place. Elle revient quand la souris s'approche du bas (le processus principal la
// surveille, les pages étant au-dessus de l'interface), ou, si ce retour est désactivé, par le
// chevron qui reste au-dessus de la barre du bas. Réglages › Terminal, commande « term ».
const termEl = $('#terminal');
let autoHidden = false; // cachée par le fondu (pas par Ctrl+² / « term »)
let hoverShown = false; // revenue à l'approche de la souris : repart quand elle s'éloigne
let pendingHide = null; // { tabId, sawLoading, timer }
let fadeTimer = null;
let leaveTimer = null;

const barSettings = () => (state && state.termBar) || { auto: true, delay: 5, hover: true };

function cancelAutoHide() {
  if (pendingHide) clearTimeout(pendingHide.timer);
  pendingHide = null;
}

// Appelé après chaque commande.
function armAutoHide() {
  cancelAutoHide();
  if (!state || !barSettings().auto || app.classList.contains('term-hidden')) return;
  const p = { tabId: state.panes[state.activePane].tabId, sawLoading: false };
  p.timer = setTimeout(() => {
    if (pendingHide !== p) return;
    pendingHide = null;
    if (p.sawLoading) autoHide();
  }, barSettings().delay * 1000);
  pendingHide = p;
  checkAutoHide();
}

// À chaque état : la page lancée par la commande a-t-elle fini de charger ?
function checkAutoHide() {
  if (!state) return;
  const pane = state.panes[state.activePane];
  // Un écran du terminal (accueil, réglages…) a besoin de la barre.
  if (autoHidden && !pane.page) showBar(false);
  const p = pendingHide;
  if (!p) return;
  const tab = state.tabs.find((tb) => tb.id === p.tabId);
  if (!tab || pane.tabId !== p.tabId || awaiting) return cancelAutoHide();
  if (tab.loading) p.sawLoading = true;
  else if (p.sawLoading) {
    cancelAutoHide();
    autoHide();
  }
}

function canHide() {
  if (!state || awaiting || state.outputTab != null || app.classList.contains('term-hidden')) return false;
  return state.panes[state.activePane].page && !cols.some((c) => c.input.value);
}

function autoHide() {
  if (!canHide()) return;
  termEl.classList.add('faded');
  clearTimeout(fadeTimer);
  fadeTimer = setTimeout(() => {
    if (!termEl.classList.contains('faded') || !canHide()) return termEl.classList.remove('faded');
    autoHidden = true;
    hoverShown = false;
    animateLayout();
    app.classList.toggle('term-peek', !barSettings().hover);
    app.classList.add('term-hidden');
    api.termWatch(barSettings().hover);
    if (isField(document.activeElement)) api.focusPage();
  }, 500);
}

// La barre revient (souris, chevron, Ctrl+K…) ; focus : le curseur dans la ligne de commande.
function showBar(focus) {
  cancelAutoHide();
  clearTimeout(fadeTimer);
  clearTimeout(leaveTimer);
  if (autoHidden) {
    autoHidden = false;
    animateLayout();
    app.classList.remove('term-hidden', 'term-peek');
    requestAnimationFrame(() => requestAnimationFrame(() => termEl.classList.remove('faded')));
  } else termEl.classList.remove('faded');
  if (!hoverShown) api.termWatch(false);
  if (focus) {
    hoverShown = false;
    api.termWatch(false);
    activeCol().input.focus();
  }
}

// Fin du fondu ou de la cachette : Ctrl+² et « term » passent par setTerminalHidden.
function resetAutoHide() {
  cancelAutoHide();
  clearTimeout(fadeTimer);
  clearTimeout(leaveTimer);
  autoHidden = false;
  hoverShown = false;
  termEl.classList.remove('faded');
  app.classList.remove('term-peek');
  api.termWatch(false);
}

api.on('term:near', (near) => {
  clearTimeout(leaveTimer);
  if (near && autoHidden) {
    hoverShown = true;
    showBar(false);
    api.termWatch(true); // pour savoir quand la souris repart
  } else if (!near && hoverShown) {
    leaveTimer = setTimeout(() => {
      if (!hoverShown || cols.some((c) => c.input.value || document.activeElement === c.input)) return;
      autoHide();
    }, 700);
  }
});

// Écrire ou cliquer dans la barre la garde affichée.
cols.forEach((c) => {
  c.input.addEventListener('input', () => {
    cancelAutoHide();
    if (termEl.classList.contains('faded')) showBar(false);
  });
  c.input.addEventListener('focus', () => {
    if (!hoverShown) return;
    hoverShown = false;
    api.termWatch(false);
  });
  $('.go-btn', c.el).addEventListener('click', () => {
    if (c.input.value.trim()) c.form.requestSubmit();
    else c.input.focus();
  });
  $('.more-btn', c.el).addEventListener('click', (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    api.moreMenu(r.left, r.top - 8);
  });
  $('.term-chevron', c.el).addEventListener('click', () => {
    if (state && state.activePane !== cols.indexOf(c) && state.panes[cols.indexOf(c)]) api.pane(cols.indexOf(c));
    showBar(true);
  });
});
