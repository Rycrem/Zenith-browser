'use strict';

// ------------------------------------------------ barre de commande au-dessus de la page

// Les pages étant toujours au-dessus de l'interface, la barre est une vue que le processus
// principal pose par-dessus la page (panels/cmdbar.html) : la page garde toute la hauteur.
// L'interface en reste le cerveau : la ligne de commande (cachée) de l'écran actif suit ce qu'on
// tape dans la barre, qui affiche l'invite, la prédiction en gris et la question en attente.
// Après une commande qui change de page, la barre se range quand la page a fini de charger (ou au
// plus tard au bout du délai) ; une commande qui affiche un résultat la laisse ouverte. Sa flèche la
// range à la main, et celle d'une languette dans la barre du bas la ressort. Réglages ›
// Terminal, commande « term ».
let autoHidden = false; // cachée par le fondu ou la flèche (pas par Ctrl+² / « term »)
let tuckedByHand = false; // rangée par la flèche : ne ressort que par la languette, la frappe ou Ctrl+K
let pendingHide = null; // { tabId, sawLoading, timer }
let fadeTimer = null;
let faded = false;
let barFocused = false;
let barMode = null; // 'bar' | 'tab' | 'hidden'
let barCol = null; // écran dont la barre montre la ligne
let barValue = null; // dernière ligne connue de la barre
let syncQueued = false;
const FADE_MS = 200; // durée du fondu (cmdbar.css)

const barSettings = () => (state && state.termBar) || { auto: true, delay: 5 };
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
    tuck: onPage(),
    asking: awaiting || '',
    question: last ? last.textContent.trim() : '',
    favicon: (tab && tab.favicon) || '',
    home: !!(p.screen && p.screen.kind === 'home'),
    update: state.update == null ? '' : state.update ? t('installer la version {version}', { version: state.update }) : t('installer la mise à jour'),
    labels: { history: state.outputTab != null ? t('Masquer les dernières actions du terminal') : t('Afficher les dernières actions du terminal'), tuck: t('Ranger la barre de commande'), open: t('Afficher la barre de commande'), placeholder: t('Commande') },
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
  const m = autoHidden ? 'tab' : hidden ? 'hidden' : 'bar';
  if (m === barMode) return;
  barMode = m;
  sendBar();
  api.barMode(m);
  // La languette prend sa place dans la barre du bas : les favoris s'arrêtent avant elle.
  app.classList.toggle('bar-tucked', m === 'tab');
  layoutFavBar();
}

function cancelAutoHide() {
  if (pendingHide) clearTimeout(pendingHide.timer);
  pendingHide = null;
}

// Après une commande : si elle charge une page, la barre se range à la fin du chargement, ou après le délai.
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
}

// À chaque état.
function checkAutoHide() {
  if (!state) return;
  const pane = state.panes[state.activePane];
  // Un écran du terminal (accueil, réglages…) a besoin de la barre.
  if (autoHidden && !pane.page && !tuckedByHand) showBar(false);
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
  if (!state || !barSettings().auto || awaiting || state.outputTab != null || app.classList.contains('term-hidden')) return false;
  return onPage() && !cols.some((c) => c.input.value);
}

// force : la flèche range la barre, même sans chargement.
function autoHide(force = false) {
  if (autoHidden || (!force && !canHide())) return;
  tuckedByHand = force;
  faded = true;
  syncBar();
  clearTimeout(fadeTimer);
  fadeTimer = setTimeout(() => {
    if (!faded || (!force && !canHide())) {
      faded = false;
      return syncBar();
    }
    autoHidden = true;
    setBarMode();
    if (barFocused) api.focusPage();
  }, FADE_MS);
}

// La barre revient (flèche de la barre du bas, Ctrl+K…) ; focus : le curseur dans la barre.
function showBar(focus) {
  tuckedByHand = false;
  cancelAutoHide();
  clearTimeout(fadeTimer);
  autoHidden = false;
  faded = false;
  setBarMode();
  syncBar();
  if (focus) focusBar();
}

// Ctrl+² et « term » passent par setTerminalHidden.
function resetAutoHide() {
  tuckedByHand = false;
  cancelAutoHide();
  clearTimeout(fadeTimer);
  autoHidden = false;
  faded = false;
}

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
  } else if (action === 'history') {
    if (state.outputTab != null) api.closeOutput();
    else api.openOutput();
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
