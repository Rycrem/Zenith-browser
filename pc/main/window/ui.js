'use strict';

const os = require('os');
const fav = require('../../../commons/favorites');
const C = require('../../../commons/commands');
const { t, getLang } = require('../../../commons/i18n');
const state = require('../state');
const theme = require('./theme');
const tabList = require('../tabs/tabs');
const findInPage = require('../search/find-in-page');
const audio = require('../audio/audio');
const mobile = require('../page/mobile');
const messengers = require('../messengers/messengers');
const pwa = require('../pwa/pwa');

const tr = t; // là où une variable locale « t » (un onglet) cache t()

const DEVTOOLS_RATIO = 0.4;
const DEVBAR_H = 26; // barre de l'interface au-dessus des DevTools (détacher, fermer)

// Passage d'une vidéo en plein écran et retour : la page glisse vers sa nouvelle place au lieu d'y sauter.
// Pendant l'animation, layout() ne fait que changer la destination.
const ANIM_MS = 200;
const anims = new Map(); // vue -> { from, to, start }

function place(view, bounds) {
  const a = anims.get(view);
  if (a) a.to = bounds;
  else view.setBounds(bounds);
}

function animateView(view, from) {
  const a = { from, to: view.getBounds(), start: Date.now() };
  if (['x', 'y', 'width', 'height'].every((k) => a.from[k] === a.to[k])) return;
  anims.set(view, a);
  const step = () => {
    if (view.webContents.isDestroyed()) return anims.delete(view);
    const k = Math.min(1, (Date.now() - a.start) / ANIM_MS);
    const e = 1 - (1 - k) ** 3;
    const b = {};
    for (const p of ['x', 'y', 'width', 'height']) b[p] = Math.round(a.from[p] + (a.to[p] - a.from[p]) * e);
    view.setBounds(b);
    if (k < 1) setTimeout(step, 16);
    else anims.delete(view);
  };
  step();
}

function setHtmlFullscreen(tab, on) {
  if (!state.win || state.win.isDestroyed()) return;
  const view = tab && tab.view;
  const from = view && !anims.has(view) ? view.getBounds() : null;
  if (on) {
    state.fullTab = tab;
    if (!state.win.isFullScreen()) { state.fullSetWin = true; state.win.setFullScreen(true); }
  } else if (state.fullTab === tab) {
    state.fullTab = null;
    if (state.fullSetWin) { state.fullSetWin = false; state.win.setFullScreen(false); }
  }
  layout();
  if (from && !view.webContents.isDestroyed()) animateView(view, from);
}

function layout() {
  if (!state.win) return;
  if (state.findWin && !state.findWin.win.isDestroyed()) {
    const tab = tabList.getTab(state.findWin.tabId);
    const b = findInPage.findBounds();
    if (!tab || tabList.paneOf(tab) !== state.activePane || !!tab.screen !== state.findWin.screen || !b) findInPage.closeFind(false);
    else state.findWin.win.setBounds(b);
  }
  if (state.fullTab && (!state.tabs.includes(state.fullTab) || !state.fullTab.view || tabList.paneOf(state.fullTab) < 0)) setHtmlFullscreen(state.fullTab, false);
  if (state.fullTab) {
    const [width, height] = state.win.getContentSize();
    state.tabs.forEach((tab) => {
      if (tab.view) tab.view.setVisible(tab === state.fullTab);
      if (tab.dev && !tab.devWin) tab.dev.setVisible(false);
    });
    place(state.fullTab.view, { x: 0, y: 0, width, height });
    messengers.layoutDrawer();
    require('../terminal/term-bar').layoutBar();
    return;
  }
  state.tabs.forEach((tab) => {
    const p = tabList.paneOf(tab);
    const r = state.rects[p];
    const visible = p >= 0 && r && !tab.screen && !tab.blank && !state.dragging && r.width > 0 && r.height > 0;
    const devOpen = visible && tab.dev && tab.devOpen && !tab.devWin;
    if (tab.view) tab.view.setVisible(!!visible);
    if (tab.dev && !tab.devWin) tab.dev.setVisible(!!devOpen);
    if (!visible) return;
    const devW = devOpen ? Math.round(r.width * DEVTOOLS_RATIO) : 0;
    if (devOpen) tab.dev.setBounds({ x: r.x + r.width - devW, y: r.y + DEVBAR_H, width: devW, height: Math.max(0, r.height - DEVBAR_H) });
    const page = { x: r.x, y: r.y, width: r.width - devW, height: r.height };
    // Mode mobile : la page à la taille de l'appareil, au milieu de son écran.
    if (state.mobile) {
      const m = mobile.fit(page);
      place(tab.view, m.bounds);
      mobile.applyMobile(tab, m.scale);
    } else {
      place(tab.view, page);
      mobile.applyMobile(tab);
    }
  });
  messengers.layoutDrawer();
  require('../terminal/term-bar').layoutBar();
}

// Les événements des pages arrivent par rafales (chargement, titre, son…) : un seul envoi par
// tour et par fenêtre.
function sendState() {
  if (state.stateQueued) return;
  state.stateQueued = true;
  setImmediate(() => {
    state.stateQueued = false;
    sendStateNow();
  });
}

// Pour un réglage qui touche toutes les fenêtres (mode mobile…).
function layoutAll() {
  for (const w of state.allWindows()) state.inWindow(w, layout);
}

function sendStateAll() {
  for (const w of state.allWindows()) state.inWindow(w, sendState);
}

function sendStateNow() {
  if (!state.win || state.win.isDestroyed()) return;
  const tab = tabList.activeTab();
  if (!tab || state.panes.some((p) => !tabList.getTab(p.tabId))) return; // pendant la création d'un écran
  const tabPreview = require('../tabs/preview'); // ici : require circulaire sinon (popup-window → theme → ui)
  const favHere = tab && (!tab.screen || tab.screen.kind === 'tty') && fav.findByUrl(state.favorites.data.tree, tab.url);
  state.win.webContents.send('state', {
    favBarKey: require('../favorites/favorites').favBarKey(),
    user: os.userInfo().username,
    lang: getLang(),
    accent: theme.accentColor(),
    light: theme.isLight(),
    private: !!state.privateMode,
    platform: process.platform,
    engine: state.settings.data.engine,
    update: state.update ?? null,
    // Barre de commande cachée après une recherche : { auto, delay, hover } (réglages › Terminal).
    termBar: require('../terminal/term-bar').settings(),
    // Onglet dont le volet des réponses est ouvert : l'interface lui envoie ses lignes.
    outputTab: state.outputPanel && !state.outputPanel.closing ? state.outputPanel.tab : null,
    // Aperçu au survol d'un onglet : secondes d'attente, null s'il est désactivé.
    preview: tabPreview.enabled() ? tabPreview.delay() : null,
    tabs: state.tabs.map((t, i) => ({ id: t.id, n: i + 1, side: tabList.sideOf(t), title: tabList.tabTitle(t), loading: t.loading, pane: tabList.paneOf(t), audible: !!t.audible, muted: audio.isMuted(t), private: !!t.private, favicon: !t.screen && t.view ? t.favicon || null : null })),
    panes: state.panes.map((p) => {
      const t = tabList.getTab(p.tabId);
      return {
        tabId: p.tabId,
        screen: t.screen,
        page: !!t.view && !t.screen && !t.blank,
        dev: !!(t.dev && t.devOpen && !t.devWin && !t.screen),
        url: t.url,
        title: t.screen ? tabList.tabTitle(t) : t.title || hostOf(t.url) || tr('nouvel onglet'),
        host: hostLabel(t),
        private: !!t.private,
        bar: barOf(t),
      };
    }),
    activePane: state.activePane,
    // Sous Windows, hors plein écran, le seul onglet de la fenêtre la déplace comme sa barre de titre.
    windowHandle: process.platform === 'win32' && state.tabs.length === 1 && !state.win.isFullScreen(),
    status: {
      mode: tab.screen && tab.screen.kind !== 'neterr' ? tabList.tabTitle(tab).split(':')[0].toUpperCase() : 'SITE',
      host: hostLabel(tab),
      url: keepsUrl(tab) ? tab.url : '',
      fav: favHere ? favHere.path : null,
      split: state.panes.length > 1,
      devtools: tab.devOpen ? (tab.devWin ? 'detached' : 'docked') : null,
      zoom: tab.view && tab.view.webContents && !tab.screen ? Math.round(tab.view.webContents.getZoomFactor() * 100) : 100,
    },
    // Logo du moment et pastille (nombre de pubs bloquées, état connecté…) de chaque extension.
    exts: state.exts.summary().map((e, i) => {
      const a = state.exts.list[i].id && require('../extensions/chrome-api').actionState(tab, state.exts.list[i].id, state.exts.list[i].path);
      return a ? { ...e, icon: a.icon || e.icon, badge: a.badge, badgeColor: a.badgeColor } : e;
    }),
    downloads: state.downloads.filter((d) => d.state === 'progressing').length,
    lastDownload: lastDownload(),
    audio: audio.audioState(),
    messengers: messengers.messengerState(),
  });
}

// Le dernier téléchargement, pour le bouton ↓ : quand il a commencé, et son avancement (0 à 1)
// s'il est en cours et que sa taille est connue.
function lastDownload() {
  const d = state.downloads[0];
  if (!d) return null;
  return { startedAt: d.startedAt || 0, progress: d.state === 'progressing' && d.total > 0 ? Math.min(1, d.received / d.total) : null };
}

// Écrans qui gardent l'adresse de la page dans la barre : texte (tty), certificat refusé, page qui ne charge pas.
const keepsUrl = (tab) => !tab.screen || ['tty', 'cert', 'neterr'].includes(tab.screen.kind);

// Barre d'adresse d'un écran : l'adresse (vide sur un écran du terminal), le favori qui y mène,
// site : une page qu'on peut ajouter aux favoris, install : un site qu'on peut installer comme appli.
function barOf(tab) {
  const url = keepsUrl(tab) ? tab.url : '';
  const here = (!tab.screen || tab.screen.kind === 'tty') && fav.findByUrl(state.favorites.data.tree, tab.url);
  const cert = !tab.screen || tab.screen.kind === 'tty' ? require('../security/certificates').certState(tab) : null;
  return { url, query: C.searchQuery(url), fav: here ? here.path : null, site: !tab.screen, install: pwa.canInstall(tab), cert };
}

// Ce qui suit « @ » dans l'invite : le site, l'écran, ou l'IA de la discussion.
function hostLabel(tab) {
  if (tab.screen && tab.screen.kind === 'ai') return tab.screen.provider.toLowerCase();
  return keepsUrl(tab) ? hostOf(tab.url) : tabList.tabTitle(tab);
}

function hostOf(url) {
  try {
    return new URL(url).host || url;
  } catch {
    return url || '';
  }
}

Object.assign(module.exports, { setHtmlFullscreen, layout, layoutAll, sendState, sendStateNow, sendStateAll, hostOf });
