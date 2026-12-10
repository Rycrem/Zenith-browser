'use strict';

const state = require('../state');
const ui = require('../window/ui');
const { popupWindow } = require('./popup-window');

// Volet des réponses : le terminal s'agrandit vers le haut, au-dessus de la page. C'est une popup,
// une page étant toujours au-dessus de l'interface. Elle couvre l'écran de l'onglet : en haut un
// voile (un clic dessus ferme), en bas le volet avec les lignes du terminal de l'onglet.
// Elle s'affiche sans prendre le focus : on continue de taper dans le terminal.

function bounds() {
  const b = state.win.getContentBounds();
  const r = state.rects[state.activePane];
  if (!r) return { x: b.x, y: b.y + 48, width: b.width, height: Math.max(100, b.height - 48 - 66) };
  return { x: b.x + r.x, y: b.y + r.y, width: r.width, height: r.height };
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
    p.win.setBounds(bounds());
    ui.sendState();
    return;
  }
  const win = popupWindow('output.html', bounds());
  const panel = { win, tab: tab.id, lines: null, loaded: false, closing: false, unwatch: [] };
  state.outputPanel = panel;
  win.webContents.once('did-finish-load', () => {
    panel.loaded = true;
    if (panel.lines) win.webContents.send('panel:data', panel.lines);
    win.showInactive();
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

Object.assign(module.exports, { open, close, setLines, isOutput, openTab });
