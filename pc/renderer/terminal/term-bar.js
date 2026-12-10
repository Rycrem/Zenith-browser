'use strict';

// ------------------------------------------------ barre de commande au-dessus de la page

// Les pages étant toujours au-dessus de l'interface, la barre est une vue que le processus
// principal pose par-dessus la page (panels/cmdbar.html) : la page garde toute la hauteur.
// L'interface en reste le cerveau : la ligne de commande (cachée) de l'écran actif suit ce qu'on
// tape dans la barre, qui affiche l'invite, la prédiction en gris et la question en attente.
// Sur une page, la barre s'efface en fondu quand un chargement se termine (ou au plus tard au bout
// du délai), puis revient quand la souris s'approche du bas ; si ce retour est désactivé, une
// flèche la range et une fine excroissance de la barre du bas, avec une flèche, la ressort. Réglages › Terminal, commande « term ».
let autoHidden = false; // cachée par le fondu ou la flèche (pas par Ctrl+² / « term »)
let hoverShown = false; // revenue à l'approche de la souris : repart quand elle s'éloigne
let pendingHide = null; // { tabId, sawLoading, timer }
let fadeTimer = null;
let leaveTimer = null;
let faded = false;
let barFocused = false;
let barMode = null; // 'bar' | 'tab' | 'hidden'
let barCol = null; // écran dont la barre montre la ligne
let barValue = null; // dernière ligne connue de la barre
let lastLoad = null; // { tabId, loading } : la page active vient-elle de finir de charger ?
let syncQueued = false;

const barSettings = () => (state && state.termBar) || { auto: true, delay: 5, hover: true };
const onPage = () => !!state && !!state.panes[state.activePane].page;

function focusBar() {
  activeCol().input.focus();
  api.barFocus();
}

function syncBar() {
  if (syncQueued) return;
  syncQueued = true;
  setTimeout(() => {
    syncQueued = false;
    sendBar();
  }, 0);
}

function sendBar() {
  if (!state) return;
  const c = activeCol();
  const p = state.panes[state.activePane];
  const tab = state.tabs.find((tb) => tb.id === p.tabId);
  const last = awaiting && term().lastElementChild;
  const d = {
    mode: barMode,
    accent: getComputedStyle(c.el).getPropertyValue('--accent').trim() || state.accent,
    light: state.light,
    private: !!(state.private || c.el.dataset.private),
    faded,
    open: state.outputTab != null,
    tuck: !barSettings().hover && onPage(),
    asking: awaiting || '',
    question: last ? last.textContent.trim() : '',
    host: p.host || t('accueil'),
    favicon: (tab && tab.favicon) || '',
    home: !!(p.screen && p.screen.kind === 'home'),
    update: state.update == null ? '' : state.update ? t('installer la version {version}', { version: state.update }) : t('installer la mise à jour'),
    labels: { go: t('Lancer la commande'), tuck: t('Ranger la barre de commande'), open: t('Afficher la barre de commande'), placeholder: t('commande, recherche, adresse') },
    ghost: c.prediction || '',
  };
  // La ligne ne repart que si l'interface l'a changée (Tab, ↑, Entrée…) ou si l'écran actif a changé.
  if (c !== barCol || c.input.value !== barValue) {
    barCol = c;
    barValue = c.input.value;
    d.value = { v: c.input.value, start: c.input.selectionStart, end: c.input.selectionEnd };
  }
  api.barData(d);
}

function setBarMode() {
  const hidden = app.classList.contains('term-hidden');
  const m = autoHidden ? (barSettings().hover ? 'hidden' : 'tab') : hidden ? 'hidden' : 'bar';
  if (m === barMode) return;
  barMode = m;
  sendBar();
  api.barMode(m);
}

function cancelAutoHide() {
  if (pendingHide) clearTimeout(pendingHide.timer);
  pendingHide = null;
}

// Après une commande ou au début d'un chargement : fondu à la fin du chargement, ou après le délai.
function armAutoHide(sawLoading = false) {
  cancelAutoHide();
  if (!state || !barSettings().auto || app.classList.contains('term-hidden')) return;
  const p = { tabId: state.panes[state.activePane].tabId, sawLoading };
  p.timer = setTimeout(() => {
    if (pendingHide !== p) return;
    pendingHide = null;
    if (p.sawLoading) autoHide();
  }, barSettings().delay * 1000);
  pendingHide = p;
}

// À chaque état.
function checkAutoHide() {
  if (!state) return;
  const pane = state.panes[state.activePane];
  // Un écran du terminal (accueil, réglages…) a besoin de la barre.
  if (autoHidden && !pane.page) showBar(false);
  const tab = state.tabs.find((tb) => tb.id === pane.tabId);
  const loading = !!(tab && pane.page && tab.loading);
  const was = !!lastLoad && lastLoad.tabId === pane.tabId && lastLoad.loading;
  lastLoad = { tabId: pane.tabId, loading };
  const p = pendingHide;
  if (p && (p.tabId !== pane.tabId || awaiting)) cancelAutoHide();
  else if (p && loading) p.sawLoading = true;
  // Tout chargement de la page active (lien, résultat de « brows »…) cache la barre à sa fin.
  if (loading && !was && !pendingHide) armAutoHide(true);
  else if (!loading && (was || (p && p.sawLoading))) {
    cancelAutoHide();
    autoHide();
  }
}

function canHide() {
  if (!state || !barSettings().auto || awaiting || state.outputTab != null || app.classList.contains('term-hidden')) return false;
  return onPage() && !cols.some((c) => c.input.value);
}

// force : la flèche du mode manuel range la barre, même sans chargement.
function autoHide(force = false) {
  if (autoHidden || (!force && !canHide())) return;
  faded = true;
  syncBar();
  clearTimeout(fadeTimer);
  fadeTimer = setTimeout(() => {
    if (!faded || (!force && !canHide())) {
      faded = false;
      return syncBar();
    }
    autoHidden = true;
    hoverShown = false;
    setBarMode();
    api.termWatch(barSettings().hover);
    if (barFocused) api.focusPage();
  }, 500);
}

// La barre revient (souris, excroissance de la barre du bas, Ctrl+K…) ; focus : le curseur dans la barre.
function showBar(focus) {
  cancelAutoHide();
  clearTimeout(fadeTimer);
  clearTimeout(leaveTimer);
  autoHidden = false;
  faded = false;
  setBarMode();
  syncBar();
  if (!hoverShown) api.termWatch(false);
  if (focus) {
    hoverShown = false;
    api.termWatch(false);
    focusBar();
  }
}

// Ctrl+² et « term » passent par setTerminalHidden.
function resetAutoHide() {
  cancelAutoHide();
  clearTimeout(fadeTimer);
  clearTimeout(leaveTimer);
  autoHidden = false;
  hoverShown = false;
  faded = false;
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
      if (!hoverShown || barFocused || cols.some((c) => c.input.value)) return;
      autoHide();
    }, 700);
  }
});

// Ce que fait la barre : la ligne tapée, les touches du terminal, ses boutons.
api.on('bar:act', (action, arg) => {
  const c = activeCol();
  if (action === 'input' && arg) {
    c.input.value = String(arg.value);
    c.input.setSelectionRange(arg.start, arg.end);
    barCol = c;
    barValue = c.input.value;
    c.input.dispatchEvent(new Event('input'));
  } else if (action === 'key' && arg) {
    c.input.dispatchEvent(new KeyboardEvent('keydown', { key: arg.key, ctrlKey: !!arg.ctrlKey, shiftKey: !!arg.shiftKey, altKey: !!arg.altKey, metaKey: !!arg.metaKey, cancelable: true }));
  } else if (action === 'focus') {
    barFocused = !!arg;
    if (barFocused && hoverShown) {
      hoverShown = false;
      api.termWatch(false);
    }
  } else if (action === 'go') {
    if (c.input.value.trim()) c.form.requestSubmit();
    else focusBar();
  } else if (action === 'update') run('update install');
  else if (action === 'tuck') autoHide(true);
  else if (action === 'open') showBar(true);
});

// Écrire dans la barre la garde affichée.
cols.forEach((c) => {
  c.input.addEventListener('input', () => {
    cancelAutoHide();
    if (faded) showBar(false);
    syncBar();
  });
});
