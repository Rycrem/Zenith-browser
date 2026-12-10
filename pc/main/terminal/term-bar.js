'use strict';

const { screen, clipboard, WebContentsView } = require('electron');
const path = require('path');
const { t } = require('../../../commons/i18n');
const state = require('../state');

// Barre de commande cachée après une recherche (réglages › Terminal, commande « term »).
// Les pages étant au-dessus de l'interface, celle-ci ne voit pas la souris passer sur elles :
// tant qu'elle le demande, on regarde ici si la souris s'approche du bas de la fenêtre.
const STATUS_H = 28; // barre du bas
const ZONE = 90; // hauteur, au-dessus de la barre du bas, où la souris fait revenir la barre
const DELAYS = [3, 5, 10];

function settings() {
  const d = state.settings.data;
  return { auto: d.termAutoHide !== false, delay: DELAYS.includes(d.termHideDelay) ? d.termHideDelay : 5, hover: d.termHover !== false };
}

function watch(on) {
  const w = state.current();
  clearInterval(w.termWatch);
  w.termWatch = null;
  w.termNear = false;
  if (!on) return;
  w.termWatch = setInterval(() => {
    const win = w.win;
    if (!win || win.isDestroyed()) {
      clearInterval(w.termWatch);
      w.termWatch = null;
      return;
    }
    const p = screen.getCursorScreenPoint();
    const b = win.getContentBounds();
    const bottom = b.y + b.height - STATUS_H;
    const near = win.isFocused() && p.x >= b.x && p.x < b.x + b.width && p.y < b.y + b.height && p.y >= bottom - ZONE;
    if (near === w.termNear) return;
    w.termNear = near;
    win.webContents.send('term:near', near);
  }, 100);
}

// ------------------------------------------------ la barre au-dessus de la page

// Une vue transparente posée par-dessus la page de l'écran actif, en bas au milieu : la page garde
// toute sa hauteur. Rangée (retour à la souris désactivé), il n'en reste qu'une fine excroissance
// de la barre du bas, avec une flèche. L'interface lui dit quoi afficher (barData) et sous quelle
// forme (setMode) ; ce qu'on y tape repart vers l'interface (barAction).
const BAR_W = 440; // largeur maximale de la pastille
const PILL_H = 40;
const PAD_X = 12; // marges de la vue autour de la pastille, pour son ombre
const PAD_TOP = 10;
const GAP = 12; // entre la pastille et le bas de l'écran
const TAB_W = 132; // excroissance de la barre du bas, avec la flèche qui ressort la barre
const TAB_H = 15; // 14 px au-dessus de la barre du bas, 1 px sur son trait du haut

function bar() {
  const w = state.current();
  if (w.cmdBar && !w.cmdBar.view.webContents.isDestroyed()) return w.cmdBar;
  const { lockInternal, RENDERER } = require('../panels/popup-window');
  const view = new WebContentsView({ webPreferences: { preload: path.join(__dirname, '..', 'panels', 'panel-preload.js'), sandbox: true, contextIsolation: true } });
  view.setBackgroundColor('#00000000');
  view.setVisible(false);
  const b = { view, mode: 'hidden', loaded: false, data: null, focus: false, pill: null };
  w.cmdBar = b;
  const wc = view.webContents;
  lockInternal(wc);
  wc.once('did-finish-load', () => state.inWindow(w, () => {
    b.loaded = true;
    if (b.data) wc.send('panel:data', b.data);
    if (b.focus) focusBar();
  }));
  // Comme dans les pages : Ctrl+Tab, Ctrl+² et Échap (recherche Ctrl+F) passent avant la barre.
  wc.on('before-input-event', (e, input) => state.inWindow(w, () => {
    const tabList = require('../tabs/tabs');
    const output = require('./output');
    const dir = tabList.cycleKey(input);
    if (dir) {
      e.preventDefault();
      return tabList.cycleTab(dir);
    }
    if (input.type === 'keyDown' && input.key === 'Escape' && state.findWin) require('../search/find-in-page').closeFind(false);
    if (!output.isToggleKey(input)) return;
    e.preventDefault();
    output.toggleTerminal();
  }));
  wc.loadFile(path.join(RENDERER, 'panels', 'cmdbar.html'));
  state.win.contentView.addChildView(view);
  return b;
}

// La pastille, dans la fenêtre : en bas au milieu de l'écran actif.
function pillRect() {
  const r = state.rects[state.activePane];
  if (!r || r.width <= 0) return null;
  const width = Math.max(120, Math.min(BAR_W, r.width - 2 * PAD_X - 8));
  return { x: Math.round(r.x + (r.width - width) / 2), y: r.y + r.height - GAP - PILL_H, width, height: PILL_H };
}

// Appelé à chaque placement des pages (ui.layout) : la barre reste au-dessus d'elles.
function layoutBar() {
  if (!state.win || state.win.isDestroyed()) return;
  const b = bar();
  const kids = state.win.contentView.children;
  if (kids[kids.length - 1] !== b.view) state.win.contentView.addChildView(b.view);
  const r = state.rects[state.activePane];
  const pill = pillRect();
  b.pill = b.mode === 'bar' ? pill : null;
  const show = b.mode !== 'hidden' && pill && !state.fullTab && !state.dragging;
  b.view.setVisible(!!show);
  if (!show) return;
  if (b.mode === 'tab') b.view.setBounds({ x: Math.round(r.x + (r.width - TAB_W) / 2), y: r.y + r.height - TAB_H + 1, width: TAB_W, height: TAB_H });
  else b.view.setBounds({ x: pill.x - PAD_X, y: pill.y - PAD_TOP, width: pill.width + 2 * PAD_X, height: PAD_TOP + PILL_H + GAP });
  require('../panels/output-panel').place();
}

function setMode(mode) {
  const b = bar();
  b.mode = mode;
  if (mode !== 'bar') b.focus = false;
  layoutBar();
}

function barData(d) {
  const b = bar();
  b.data = d;
  if (b.loaded) b.view.webContents.send('panel:data', d);
}

// Le clavier dans la barre (Ctrl+K, clic dans l'interface, commande finie…).
function focusBar() {
  const b = bar();
  b.focus = true;
  if (!b.loaded || b.mode !== 'bar') return;
  b.view.webContents.focus();
  b.view.webContents.send('panel:data', { focusInput: true });
}

function barAction(action, arg) {
  // Clic droit : copie la sélection, sinon colle le presse-papier.
  if (action === 'context') {
    if (arg) return clipboard.writeText(String(arg));
    return bar().view.webContents.send('panel:data', { insert: clipboard.readText().replace(/\r?\n/g, ' ').trim() });
  }
  if (action === 'focus') bar().focus = !!arg;
  if (state.win && !state.win.isDestroyed()) state.win.webContents.send('bar:act', action, arg);
}

const isBar = (wc) => !!state.cmdBar && state.cmdBar.view.webContents === wc;

// « term auto on|off », « term delay 3|5|10 », « term hover on|off ».
function termCommand(args, say) {
  const d = state.settings.data;
  const [sub, val] = [String(args[0] || '').toLowerCase(), String(args[1] || '').toLowerCase()];
  const onOff = val === 'on' ? true : val === 'off' ? false : null;
  if (sub === 'auto' && onOff !== null) {
    d.termAutoHide = onOff;
    say(onOff ? t('  ✓ la barre de commande se cache après une recherche') : t('  ✓ la barre de commande reste affichée'), 'ok');
  } else if (sub === 'hover' && onOff !== null) {
    d.termHover = onOff;
    say(onOff ? t('  ✓ la barre revient quand la souris s\'approche du bas') : t('  ✓ une flèche range la barre, la flèche de la barre du bas la ressort'), 'ok');
  } else if (sub === 'delay' && DELAYS.includes(Number(val))) {
    d.termHideDelay = Number(val);
    say(t('  ✓ fondu au plus tard {s} s après la recherche', { s: val }), 'ok');
  } else {
    say(t('  term auto on|off · term delay 3|5|10 · term hover on|off'), 'dim');
    return;
  }
  state.settings.save();
}

Object.assign(module.exports, { settings, watch, termCommand, DELAYS, layoutBar, setMode, barData, focusBar, barAction, isBar, pillRect });
