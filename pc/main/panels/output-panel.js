'use strict';

const state = require('../state');
const ui = require('../window/ui');
const { popupWindow } = require('./popup-window');

// Volet des réponses : la barre de commande s'agrandit vers le haut, au-dessus de la page. C'est une
// popup (une page est toujours au-dessus de l'interface), de la largeur de la barre et collée à elle,
// à la hauteur de ses lignes (60 % de l'écran au plus). Elle s'affiche sans prendre le focus : on
// continue de taper dans la barre.

function bounds(height) {
  const b = state.win.getContentBounds();
  const pill = require('../terminal/term-bar').pillRect();
  const r = state.rects[state.activePane];
  const max = Math.max(120, Math.round((r ? r.height : b.height) * 0.6));
  const h = Math.min(Math.max(Math.ceil(height || 0), 60), max);
  if (!pill) return { x: b.x, y: b.y + b.height - 28 - h, width: b.width, height: h };
  return { x: b.x + pill.x, y: b.y + pill.y - h, width: pill.width, height: h };
}

// Un clic dans une page (l'autre écran du split) ferme aussi le volet.
function watchPages(p) {
  for (const tab of state.tabs) {
    const wc = tab.view && tab.view.webContents;
    if (!wc || wc.isDestroyed()) continue;
    const fn = () => close();
    wc.once('focus', fn);
    p.unwatch.push(() => !wc.isDestroyed() && wc.removeListener('focus', fn));
  }
}

function open(tab) {
  const p = state.outputPanel;
  if (p && !p.win.isDestroyed() && !p.closing) {
    p.tab = tab.id;
    p.win.setBounds(bounds(p.height));
    ui.sendState();
    return;
  }
  const win = popupWindow('output.html', bounds(0));
  const panel = { win, tab: tab.id, lines: null, loaded: false, closing: false, unwatch: [], height: 0, shown: false };
  state.outputPanel = panel;
  // Affichée à la hauteur de ses lignes, quand elle la connaît (setSize).
  win.webContents.once('did-finish-load', () => {
    panel.loaded = true;
    if (panel.lines) win.webContents.send('panel:data', panel.lines);
  });
  win.on('blur', () => close());
  win.on('closed', () => {
    panel.unwatch.forEach((f) => f());
    if (state.outputPanel === panel) state.outputPanel = null;
    ui.sendState();
  });
  watchPages(panel);
  ui.sendState();
}

// Lignes du terminal de l'onglet, envoyées par l'interface à chaque nouvelle ligne.
function setLines(tabId, lines) {
  const p = state.outputPanel;
  if (!p || p.tab !== tabId || p.win.isDestroyed()) return;
  p.lines = lines;
  if (p.loaded) p.win.webContents.send('panel:data', lines);
}

// Hauteur des lignes, donnée par le volet.
function setSize(height) {
  const p = state.outputPanel;
  if (!p || p.closing || p.win.isDestroyed()) return;
  p.height = height;
  p.win.setBounds(bounds(height));
  if (!p.shown) {
    p.shown = true;
    p.win.showInactive();
  }
}

// La barre a bougé (fenêtre, split…) : le volet la suit.
function place() {
  const p = state.outputPanel;
  if (p && !p.closing && !p.win.isDestroyed()) p.win.setBounds(bounds(p.height));
}

// Le volet redescend (animation du panneau), puis la popup se ferme.
function close() {
  const p = state.outputPanel;
  if (!p || p.closing || p.win.isDestroyed()) return;
  p.closing = true;
  p.win.webContents.send('panel:data', { closing: true });
  setTimeout(() => {
    if (!p.win.isDestroyed()) p.win.close();
  }, 200);
  ui.sendState();
}

const isOutput = (wc) => !!state.outputPanel && !state.outputPanel.win.isDestroyed() && state.outputPanel.win.webContents === wc;
const openTab = () => (state.outputPanel && !state.outputPanel.closing ? state.outputPanel.tab : null);

Object.assign(module.exports, { open, close, setLines, setSize, place, isOutput, openTab });
