'use strict';

const { ipcMain, clipboard, screen, Menu, BrowserWindow } = require('electron');
const { t, getLang } = require('../../../commons/i18n');
const fav = require('../../../commons/favorites');
const state = require('../state');
const ui = require('./ui');
const tabList = require('../tabs/tabs');
const extPopup = require('../extensions/popup');
const panels = require('../panels/panels');
const modal = require('../panels/modal');
const outputPanel = require('../panels/output-panel');
const pageView = require('../tabs/page-view');
const webStore = require('../extensions/web-store');
const navigation = require('../tabs/navigation');
const split = require('../split/split');
const output = require('../terminal/output');
const suggestions = require('../history/suggest');
const tabPreview = require('../tabs/preview');
const findInPage = require('../search/find-in-page');
const devtools = require('../devtools/devtools');
const audio = require('../audio/audio');
const panelData = require('../panels/panel-data');
const commands = require('../terminal/commands');
const aiCommands = require('../ai/ai-command');
const updates = require('../updates/update-command');
const completion = require('../terminal/completion');
const favs = require('../favorites/favorites');
const messengers = require('../messengers/messengers');
const dl = require('../downloads/downloads');
const pwa = require('../pwa/pwa');
const { fromInternal } = require('../panels/popup-window');
const termBar = require('../terminal/term-bar');

function setupIpc() {
  // Les canaux ui:* ne répondent qu'à l'interface d'une fenêtre, jamais à une page ou une
  // extension ; ils s'appliquent à cette fenêtre.
  const uiWindow = (e) => fromInternal(e) && state.allWindows().find((w) => w.win && !w.win.isDestroyed() && e.sender === w.win.webContents);
  const onUi = (channel, fn) => ipcMain.on(channel, (e, ...args) => {
    const w = uiWindow(e);
    if (w) state.inWindow(w, () => fn(e, ...args));
    else e.returnValue = null;
  });
  const handleUi = (channel, fn) => ipcMain.handle(channel, (e, ...args) => {
    const w = uiWindow(e);
    if (!w) throw new Error('refused');
    return state.inWindow(w, () => fn(e, ...args));
  });
  // Les popups (panneaux, recherche, suggestions…) parlent pour la fenêtre qui les a ouvertes.
  const onPopup = (channel, fn) => ipcMain.on(channel, (e, ...args) => fromInternal(e) && state.inWindow(state.windowOf(e.sender), () => fn(e, ...args)));
  onUi('ui:layout', (e, r) => {
    state.rects = r.map((x) => x && { x: Math.round(x.x), y: Math.round(x.y), width: Math.round(x.width), height: Math.round(x.height) });
    ui.layout();
  });
  // WhatsApp, Messages, Discord : x est le bord droit de l'icône (ou de la flèche) au-dessus de laquelle s'ouvrir.
  onUi('ui:messenger', (e, id, x) => messengers.toggle(String(id), Number.isFinite(x) ? x : undefined));
  onUi('ui:messenger-menu', (e, id) => messengers.appMenu(String(id)));
  onUi('ui:messenger-pin', (e, id, index) => messengers.pin(String(id), Number.isInteger(index) ? index : undefined));
  onUi('ui:drag', (e, on) => {
    state.dragging = !!on;
    ui.layout();
  });
  handleUi('ui:exec', (e, line, opts) => {
    state.lastCommandAt = Date.now();
    // La commande tapée sous un écran s'applique à cet écran.
    if (opts && Number.isInteger(opts.pane) && state.panes[opts.pane] && opts.pane !== state.activePane) {
      state.activePane = opts.pane;
      ui.sendState();
    }
    // Ctrl+Entrée : un nouvel onglet d'abord, la commande s'y exécute (pas pour répondre à une question).
    // L'interface connaît le nouvel onglet avant la réponse : celle-ci s'affiche dans son terminal.
    if (opts && opts.newTab && String(line).trim() && !state.prompts.length) {
      tabList.createTab();
      ui.sendStateNow();
    }
    return commands.exec(String(line)).then((res) => {
      // Le terminal ne fait qu'une ligne : une réponse s'affiche dans le volet qui monte au-dessus
      // de lui (✕, Échap ou un clic à côté le ferme).
      const tab = tabList.activeTab();
      const screen = tab.screen && tab.screen.kind;
      if (res && res.lines && res.lines.length && !res.hideTerminal && (!screen || screen === 'home')) outputPanel.open(tab);
      return res;
    });
  });
  onUi('ui:zoom-reset', () => navigation.zoom(0));
  // La ligne « > » sous une réponse de l'IA continue la discussion.
  onUi('ui:ai-reply', (e, text) => {
    const tab = tabList.activeTab();
    const q = String(text || '').trim();
    if (!q || !tab.screen || tab.screen.kind !== 'ai' || !tab.screen.done) return;
    state.lastCommandAt = Date.now();
    aiCommands.aiAsk(tab, q, tab.screen, (l, c) => output.print([{ t: l, c }]));
  });
  onUi('ui:recent-menu', () => tabList.recentMenu());
  onUi('ui:reload-menu', () => navigation.reloadMenu());
  onUi('ui:bar-data', (e, d) => d && typeof d === 'object' && require('../terminal/term-bar').barData(d));
  onUi('ui:bar-mode', (e, mode) => ['bar', 'tab', 'hidden'].includes(mode) && require('../terminal/term-bar').setMode(mode));
  onUi('ui:bar-focus', () => require('../terminal/term-bar').focusBar());
  onUi('ui:find-result', (e, r) => {
    if (state.findWin && state.findWin.screen && !state.findWin.win.isDestroyed() && r) state.findWin.win.webContents.send('panel:data', { ordinal: Number(r.ordinal) || 0, matches: Number(r.matches) || 0 });
  });
  onUi('ui:lang', (e) => {
    e.returnValue = getLang();
  });
  handleUi('ui:complete', (e, line) => completion.complete(String(line)));
  handleUi('ui:predict', (e, line) => completion.predict(String(line)));
  handleUi('ui:clipboard-read', () => clipboard.readText());
  onUi('ui:clipboard-write', (e, text) => clipboard.writeText(String(text)));
  let started = false;
  onUi('ui:ready', () => {
    ui.sendState();
    if (!started) {
      started = true;
      updates.startupUpdateNotes();
    }
  });
  onUi('ui:output-lines', (e, id, lines) => {
    if (Array.isArray(lines)) outputPanel.setLines(id, lines.slice(-600).map((l) => ({ t: String(l && l.t), c: String((l && l.c) || '') })));
  });
  onUi('ui:output-close', () => outputPanel.close());
  // Flèche de la barre : les dernières actions du terminal de l'onglet, sans commande.
  onUi('ui:output-open', () => outputPanel.open(tabList.activeTab()));
  onUi('ui:focus-page', () => {
    outputPanel.close();
    state.lastCommandAt = 0;
    const tab = tabList.activeTab();
    if (tab.screen && tab.view) {
      tab.screen = null;
      ui.layout();
      ui.sendState();
    }
    if (tab.view && !tab.screen) tab.view.webContents.focus();
  });
  onUi('ui:tab', (e, id) => {
    const t = tabList.getTab(id);
    if (t) tabList.selectTab(t);
  });
  // gap : indice de l'onglet devant lequel poser celui qu'on déplace (tabs.length : à la fin).
  onUi('ui:tab-move', (e, id, gap) => {
    const from = state.tabs.findIndex((t) => t.id === id);
    if (from < 0 || !Number.isInteger(gap) || gap < 0 || gap > state.tabs.length) return;
    const to = gap > from ? gap - 1 : gap;
    if (to === from) return;
    state.tabs.splice(to, 0, state.tabs.splice(from, 1)[0]);
    tabList.sortSides();
    ui.sendState();
  });
  // Onglet glissé dans la barre de l'autre écran, à la place pos parmi ses onglets. S'il était le
  // dernier de son écran, le split se termine.
  onUi('ui:tab-to-pane', (e, id, idx, pos) => {
    const tab = tabList.getTab(id);
    if (!tab || state.panes.length < 2 || (idx !== 0 && idx !== 1) || tabList.sideOf(tab) === idx || !Number.isInteger(pos) || pos < 0) return;
    const from = tabList.sideOf(tab);
    const targets = state.tabs.filter((tb) => tabList.sideOf(tb) === idx);
    if (state.tabs.some((tb) => tb !== tab && tabList.sideOf(tb) === from)) split.showInPane(tab, idx);
    else {
      state.panes[idx].tabId = tab.id;
      split.closePane(from);
    }
    state.tabs.splice(state.tabs.indexOf(tab), 1);
    const anchor = targets[pos];
    state.tabs.splice(anchor ? state.tabs.indexOf(anchor) : state.tabs.indexOf(targets[targets.length - 1]) + 1, 0, tab);
    tabList.sortSides();
    ui.sendState();
  });
  // Onglet glissé hors de la barre : il part dans sa propre fenêtre, qui suit la souris jusqu'au
  // relâchement (ox, oy : place de la souris dans cette fenêtre). Au-dessus de la barre d'onglets
  // d'une autre fenêtre, celle-ci montre où il entrera et la fenêtre glissée s'efface à moitié ;
  // lâché là, il y entre.
  let tabDrag = null; // { tab, w, ox, oy, timer, over, gap }
  const inTabBar = (win, x, y) => {
    const b = win.getContentBounds();
    return x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + 44;
  };
  const windowUnder = (own, x, y) => state.allWindows().find((w) => w !== own && w.win && !w.win.isDestroyed() && w.win.isVisible() && !w.win.isMinimized() && inTabBar(w.win, x, y));
  const hover = (d, w, x) => {
    if (d.over && d.over !== w && d.over.win && !d.over.win.isDestroyed()) d.over.win.webContents.send('ui:tab-hover', null);
    d.over = w;
    if (d.w.win && !d.w.win.isDestroyed()) d.w.win.setOpacity(w ? 0.55 : 1);
    if (w) w.win.webContents.send('ui:tab-hover', x - w.win.getContentBounds().x);
  };
  // Aperçu d'agrandissement : souris tout en haut de l'écran, un cadre translucide couvre l'écran
  // (comme Windows quand on plaque une fenêtre en haut) ; lâchée là, la fenêtre s'agrandit.
  // Windows ne le montre pas lui-même pour une fenêtre déplacée par Zenith (onglet glissé).
  // Détruit à la fin du glissement : caché, il empêcherait Zenith de se fermer avec sa dernière fenêtre.
  const SNAP_HTML = '<!doctype html><html><body style="margin:0;height:100vh;background:transparent;overflow:hidden">'
    + '<div style="position:absolute;inset:8px;border-radius:8px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.55);box-shadow:0 0 0 1px rgba(0,0,0,.25);animation:in .15s ease-out"></div>'
    + '<style>@keyframes in{from{transform:scale(.97);opacity:0}}</style></body></html>';
  let snapWin = null;
  const snapPreview = (area, above) => {
    if (!area) {
      if (snapWin && !snapWin.isDestroyed()) snapWin.destroy();
      snapWin = null;
      return;
    }
    if (snapWin && !snapWin.isDestroyed()) return;
    snapWin = new BrowserWindow({
      ...area, show: false, frame: false, transparent: true, resizable: false, movable: false, focusable: false,
      skipTaskbar: true, hasShadow: false, webPreferences: { sandbox: true, contextIsolation: true, javascript: false },
    });
    snapWin.setIgnoreMouseEvents(true);
    const sw = snapWin;
    sw.loadURL(`data:text/html,${encodeURIComponent(SNAP_HTML)}`);
    sw.once('ready-to-show', () => {
      if (sw.isDestroyed() || snapWin !== sw) return;
      sw.showInactive();
      // La fenêtre glissée reste au-dessus de l'aperçu.
      if (above && !above.isDestroyed()) above.moveTop();
    });
  };
  const atTop = (p) => p.y <= screen.getDisplayNearestPoint(p).workArea.y + 4;
  const endDrag = () => {
    const d = tabDrag;
    tabDrag = null;
    snapPreview(null);
    if (!d) return null;
    clearInterval(d.timer);
    const over = d.over;
    hover(d, null);
    return { ...d, over };
  };
  // Sous Windows, le seul onglet d'une fenêtre est une poignée de la fenêtre (comme la barre de titre) :
  // c'est le système qui la déplace (aimantation sur les bords, agrandissement en haut de l'écran).
  // Zenith suit ce déplacement : au-dessus de la barre d'onglets d'une autre fenêtre, celle-ci montre
  // où l'onglet entrera et la fenêtre glissée s'efface à moitié ; lâchée là, l'onglet y entre.
  let winMove = null; // { w, over, gap }
  module.exports.windowMoving = (w) => {
    if (tabDrag || state.tabsOf(w).length !== 1) return;
    if (!winMove || winMove.w !== w) winMove = { w, over: null, gap: undefined };
    const p = screen.getCursorScreenPoint();
    const under = windowUnder(w, p.x, p.y);
    if (under !== winMove.over || under) hover(winMove, under || null, p.x);
  };
  module.exports.windowMoved = (w) => {
    const d = winMove;
    if (!d || d.w !== w) return;
    winMove = null;
    const over = d.over;
    hover(d, null);
    const tab = state.tabsOf(w)[0];
    if (!over || !tab || over.win.isDestroyed()) return;
    const g = d.gap && d.gap.w === over ? d.gap : null;
    const full = over.win.isFullScreen();
    // Après l'événement : la fenêtre glissée, vidée, se ferme.
    setImmediate(() => {
      if (tabList.moveTabToWindow(tab, over, g ? g.gap : undefined, true, g ? g.side : undefined)) over.win.webContents.send('ui:tab-arrived', tab.id);
      if (full && !over.win.isDestroyed() && !over.win.isFullScreen()) over.win.setFullScreen(true);
    });
  };
  onUi('ui:tab-detach', (e, id, sx, sy, ox, oy) => {
    const tab = tabList.getTab(id);
    if (!tab || ![sx, sy, ox, oy].every(Number.isFinite)) return;
    endDrag();
    const b = state.win.getBounds();
    const w = tabList.detachTab(tab, { x: Math.round(sx - ox), y: Math.round(sy - oy), width: b.width, height: b.height }, true);
    if (!w || !w.win) return;
    // Fenêtre agrandie ou en plein écran (F11) : elle reprend une taille normale pour suivre la souris,
    // sinon le dernier onglet ne pouvait pas l'emmener. Sous Windows, la sortie du plein écran se fait
    // plus tard, peut rendre la fenêtre agrandie, et isFullScreen() ne la signale pas toujours : on
    // reprend donc plusieurs fois, tant que la fenêtre couvre encore tout l'écran.
    const full = w.win.getBounds().width;
    const display = screen.getDisplayNearestPoint({ x: Math.round(sx), y: Math.round(sy) });
    const toNormal = () => {
      if (!w.win || w.win.isDestroyed()) return;
      const b = w.win.getBounds();
      const covers = b.width >= display.bounds.width && b.height >= display.bounds.height;
      if (w.win.isFullScreen() || covers) w.win.setFullScreen(false);
      if (w.win.isMaximized()) w.win.unmaximize();
      // Sans taille normale connue (fenêtre ouverte en plein écran), elle couvrirait encore l'écran.
      const area = display.workArea;
      const nb = w.win.getBounds();
      if (!w.win.isFullScreen() && nb.width >= area.width * 0.9) w.win.setSize(Math.round(area.width * 0.7), Math.round(Math.min(nb.height, area.height) * 0.8));
    };
    toNormal();
    for (const ms of [60, 200, 450, 800]) setTimeout(() => tabDrag && tabDrag.w === w && toNormal(), ms);
    const d = { tab, w, ox, oy, over: null, gap: undefined, last: null };
    // La fenêtre suit la souris que signale l'interface, ou à défaut (souris au-dessus d'une
    // autre fenêtre, événements en retard) le curseur lu ici.
    d.timer = setInterval(() => {
      if (!w.win || w.win.isDestroyed()) return void endDrag();
      const p = d.last && Date.now() - d.last.at < 100 ? d.last : screen.getCursorScreenPoint();
      // Revenue plus étroite : la souris reste au même endroit, en proportion, de la barre des onglets.
      const width = w.win.getBounds().width;
      const x = width < full ? (ox * width) / full : ox;
      w.win.setPosition(Math.round(p.x - x), Math.round(p.y - oy));
      const under = windowUnder(w, p.x, p.y);
      if (under !== d.over || under) hover(d, under || null, p.x);
      snapPreview(!under && atTop(p) ? screen.getDisplayNearestPoint(p).workArea : null, w.win);
    }, 16);
    tabDrag = d;
    // Bouton relâché sans que l'interface d'origine le voie (Windows lui reprend parfois la souris) :
    // la fenêtre recevait encore la souris sans bouton appuyé et restait collée au curseur. On la pose.
    const wc = w.win.webContents;
    const released = (ev, input) => {
      if (tabDrag !== d) return void wc.off('input-event', released);
      if (input.type !== 'mouseUp' && (input.type !== 'mouseMove' || (input.modifiers || []).includes('leftbuttondown'))) return;
      wc.off('input-event', released);
      const p = screen.getCursorScreenPoint();
      forcedDrop = { id: tab.id, at: Date.now() };
      dropTab(null, tab.id, p.x, p.y);
    };
    wc.on('input-event', released);
  });
  onUi('ui:tab-drag-move', (e, sx, sy) => {
    if (tabDrag && Number.isFinite(sx) && Number.isFinite(sy)) tabDrag.last = { x: sx, y: sy, at: Date.now() };
  });
  // Place annoncée par la fenêtre survolée : gap parmi tous ses onglets, side son écran.
  onUi('ui:tab-hover-pos', (e, gap, side) => {
    const d = tabDrag || winMove;
    if (d && d.over && d.over.win.webContents === e.sender && Number.isInteger(gap)) d.gap = { gap, side, w: d.over };
  });
  let forcedDrop = { id: null, at: 0 }; // pose faite ici, avant le message de l'interface
  const dropTab = (e, id, sx, sy) => {
    const drag = endDrag();
    if (!drag && forcedDrop.id === id && Date.now() - forcedDrop.at < 1000) return;
    const tab = state.allTabs().find((tb) => tb.id === id);
    if (!tab || !Number.isFinite(sx) || !Number.isFinite(sy)) return;
    const own = state.windowOfTab(tab);
    const target = windowUnder(own, sx, sy);
    if (target) {
      const g = drag && drag.gap && drag.gap.w === target ? drag.gap : null;
      // Posé sur une fenêtre en plein écran : elle y reste.
      const full = target.win.isFullScreen();
      if (tabList.moveTabToWindow(tab, target, g ? g.gap : undefined, true, g ? g.side : undefined)) target.win.webContents.send('ui:tab-arrived', tab.id);
      if (full && !target.win.isDestroyed() && !target.win.isFullScreen()) target.win.setFullScreen(true);
      return;
    }
    if (drag) {
      // Lâchée tout en haut de l'écran, la fenêtre glissée passe en plein écran, comme une fenêtre
      // plaquée en haut par sa barre de titre (Windows ne le fait pas pour un déplacement programmé).
      if (own && own.win && !own.win.isDestroyed() && atTop({ x: Math.round(sx), y: Math.round(sy) })) own.win.maximize();
      return void (own && own.win && own.win.focus());
    }
    // Lâché hors de toute fenêtre sans avoir été détaché (glissé de côté) : sa propre fenêtre, là.
    const b = state.win.getBounds();
    const w = tabList.detachTab(tab, { x: Math.round(sx - 60), y: Math.round(sy - 18), width: b.width, height: b.height });
    if (w && w.win) w.win.focus();
  };
  onUi('ui:tab-drop', dropTab);
  // Bouton d'installation de la barre d'adresse : le site devient une appli (PWA).
  onUi('ui:pwa-install', () => {
    pwa.install(tabList.activeTab(), (t, c) => output.print([{ t, c }])).catch((err) => output.print([{ t: `  ${err.message}`, c: 'err' }]));
  });
  // ☆ de la barre d'adresse : ajoute la page aux favoris (sous son titre), ★ l'en retire.
  onUi('ui:fav-toggle', () => {
    const tab = tabList.activeTab();
    if (!tab || !tab.view || tab.screen || !/^(https?|file):/.test(tab.url)) return;
    const tree = state.favorites.data.tree;
    const here = fav.findByUrl(tree, tab.url);
    if (here) {
      state.lastUndo = fav.removeFavorite(tree, here.path);
      output.print([{ t: t('  ✓ {name} retiré des favoris (« undo » pour annuler)', { name: here.path }), c: 'ok' }]);
    } else {
      const title = tab.view.webContents.getTitle();
      const base = (title || ui.hostOf(tab.url)).replace(/\//g, '-').trim().slice(0, 80) || ui.hostOf(tab.url);
      let name = base;
      for (let i = 2; fav.getNode(tree, name); i++) name = `${base} (${i})`;
      fav.addFavorite(tree, name, tab.url, title);
      output.print([{ t: t('  ✓ ajouté aux favoris : {path}', { path: name }), c: 'ok' }]);
    }
    favs.saveFavorites();
  });
  // Clic droit sur un lien numéroté d'un écran (favoris, historique, recherche, tty…).
  onUi('ui:link-menu', (e, idx, n) => {
    const pane = state.panes[idx];
    const tab = pane && tabList.getTab(pane.tabId);
    const item = tab && tab.numbered[n - 1];
    const url = item && (item.url || item.href);
    if (!url) return;
    Menu.buildFromTemplate([
      { label: t('Ouvrir le lien dans un nouvel onglet'), click: () => tabList.createTab({ url, background: true, opener: tab }) },
      { label: t('Copier l\'adresse du lien'), click: () => clipboard.writeText(url) },
    ]).popup({ window: state.win });
  });
  // Ligne de l'écran dl glissée hors de Zenith.
  onUi('ui:drag-file', (e, idx, n) => {
    const pane = state.panes[idx];
    const tab = pane && tabList.getTab(pane.tabId);
    const item = tab && tab.screen && tab.screen.kind === 'dl' && tab.numbered[n - 1];
    if (item) dl.dragDownload(e.sender, state.downloads.find((d) => d.path === item.path));
  });
  // Flèches de la barre d'onglets : page précédente ou suivante de l'onglet de cet écran, comme back / fwd.
  onUi('ui:tab-nav', (e, idx, dir) => {
    if (!state.panes[idx] || (dir !== 1 && dir !== -1)) return;
    state.activePane = idx;
    navigation.navActive(dir);
  });
  onUi('ui:mouse-nav', (e, dir, at) => {
    if (dir === 1 || dir === -1) navigation.mouseNav(dir, at);
  });
  onUi('ui:devtools', (e, action) => {
    const tab = tabList.activeTab();
    if (action === 'detach') devtools.detachDevtools(tab);
    else if (action === 'attach') devtools.attachDevtools(tab);
    else devtools.closeDevtools(tab);
  });
  onUi('ui:tab-close', (e, id) => {
    const t = tabList.getTab(id);
    if (t) tabList.closeTab(t);
  });
  onUi('ui:tab-new', (e, idx) => {
    tabList.createTab({ pane: state.panes[idx] ? idx : state.activePane });
    output.focusTerminal(undefined, true);
  });
  onUi('ui:pane', (e, idx) => {
    if (state.panes[idx] && idx !== state.activePane) {
      state.activePane = idx;
      ui.sendState();
    }
  });
  onUi('ui:tab-mute', (e, id) => {
    const tab = tabList.getTab(id);
    if (tab) audio.setMuted(tab, !audio.isMuted(tab));
  });
  onUi('ui:volume', (e, v) => Number.isFinite(v) && audio.setGlobalVolume(v));
  onUi('ui:media-toggle', () => audio.togglePlayAll().catch(() => {}));
  onUi('ui:mute-all', () => audio.setMuteAll(!state.settings.data.muteAll));
  onUi('ui:panel', (e, kind, x, opts, hover) => {
    if (!panelData.PANELS[kind]) return;
    if (kind === 'apps' && Number.isFinite(x)) state.drawerX = x; // une appli ouverte du tiroir s'ouvre au-dessus de la flèche
    // Favoris : un dossier de la barre, ou ceux qui n'y tiennent pas (»).
    let scope;
    if (kind === 'fav' && opts && typeof opts.folder === 'string') scope = { folder: opts.folder };
    else if (kind === 'fav' && opts && Array.isArray(opts.more)) scope = { more: opts.more.filter((n) => typeof n === 'string') };
    else if (kind === 'fav' && opts && opts.search) scope = { search: true };
    else if (kind === 'cert' && opts && Number.isFinite(opts.y)) scope = { y: opts.y };
    panels.togglePanel(kind, Number.isFinite(x) ? x : undefined, scope, hover === true);
  });
  // Barre des favoris : ses favoris, ouvrir l'un d'eux, le glisser à une autre place.
  handleUi('ui:fav-bar', () => favs.favBar());
  onUi('ui:fav-leave', () => panels.favLeave(true));
  onUi('ui:fav-open', (e, url, newTab) => panels.panelAction('fav', 'open', { url, newTab: !!newTab }));
  onUi('ui:fav-move', (e, src, target, where) => panels.panelAction('fav', 'move', { src, target, where }));
  const fromModal = (e) => !!state.modal && !state.modal.win.isDestroyed() && e.sender === state.modal.win.webContents;
  // La popup de la barre du bas, ou une liste de sous-dossier ouverte à côté d'elle (favoris).
  const fromPanel = (e) => {
    const p = state.panel;
    if (!p || p.win.isDestroyed()) return null;
    if (e.sender === p.win.webContents) return p;
    return p.subs.find((s) => !s.win.isDestroyed() && e.sender === s.win.webContents) || null;
  };
  handleUi('ui:suggest', (e, text, rect) => {
    state.suggestList = suggestions.historySuggestions(text);
    suggestions.showSuggest(rect, -1);
    return state.suggestList;
  });
  ipcMain.handle('store:call', (e, name, ...args) => {
    const tab = pageView.tabOfContents(e.sender);
    let origin = '';
    try {
      origin = new URL(e.senderFrame.url).origin;
    } catch {}
    if (!tab || e.senderFrame !== e.sender.mainFrame || origin !== webStore.STORE_ORIGIN) throw new Error('refused');
    return state.inWindow(state.windowOfTab(tab), () => webStore.storeCall(tab, String(name), args));
  });
  onUi('ui:suggest-select', (e, i, rect) => suggestions.showSuggest(rect, i));
  onUi('ui:suggest-hide', () => suggestions.hideSuggest());
  // Survol d'un onglet (réglage « preview ») : rect est sa place dans l'interface.
  onUi('ui:tab-preview', (e, id, rect) => {
    if (rect && ['x', 'y', 'width', 'height'].every((k) => Number.isFinite(rect[k]))) tabPreview.showPreview(id, rect);
  });
  onUi('ui:tab-preview-hide', () => tabPreview.hidePreview());
  onPopup('panel:act', (e, action, arg) => {
    if (state.findWin && !state.findWin.win.isDestroyed() && e.sender === state.findWin.win.webContents) return findInPage.findAction(action, arg);
    if (state.suggest && !state.suggest.win.isDestroyed() && e.sender === state.suggest.win.webContents) return suggestions.suggestAction(action, arg);
    if (fromModal(e)) return modal.modalAction(action, arg);
    if (outputPanel.isOutput(e.sender)) return action === 'close' && outputPanel.close();
    if (termBar.isBar(e.sender)) return termBar.barAction(String(action), arg);
    if (messengers.isDrawer(e.sender)) return messengers.drawerAction(action);
    const p = fromPanel(e);
    if (p) panels.panelAction(p.kind, action, arg, p).catch((err) => output.print([{ t: `  ${err.message}`, c: 'err' }]));
  });
  // Téléchargement glissé depuis la popup ↓ (arg : son rang dans la liste).
  onPopup('panel:drag', (e, i) => {
    const p = fromPanel(e);
    if (p && (p.kind === 'dl' || p.kind === 'dlnew') && Number.isInteger(i)) dl.dragDownload(e.sender, state.downloads[i]);
  });
  onPopup('panel:size', (e, height) => {
    if (fromModal(e) && Number.isFinite(height)) return modal.modalSize(height);
    if (outputPanel.isOutput(e.sender) && Number.isFinite(height)) return outputPanel.setSize(height);
    const p = fromPanel(e);
    if (p && Number.isFinite(height)) p.win.setBounds(p.place(Math.min(Math.max(Math.ceil(height), p.level ? 30 : 60), 520)));
  });
  onUi('ui:ext-popup', (e, n, x) => {
    try {
      extPopup.openExtPopup(n, x);
    } catch (err) {
      output.print([{ t: `  ${err.message}`, c: 'err' }]);
    }
  });
}

Object.assign(module.exports, { setupIpc });
