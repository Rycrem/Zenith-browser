'use strict';

const path = require('path');
const { app, session, WebContentsView, Menu } = require('electron');
const M = require('../../../commons/messengers');
const { t } = require('../../../commons/i18n');
const state = require('../state');
const ui = require('../window/ui');
const tabList = require('../tabs/tabs');
const output = require('../terminal/output');
const dl = require('../downloads/downloads');
const { popupWindow } = require('../panels/popup-window');
const googleLogin = require('../security/google-login');

// Ce que les applis obtiennent sans question : les notifications, le micro et la caméra
// (messages vocaux, appels), seulement pour leurs propres adresses.
const ALLOWED = new Set(['notifications', 'media', 'clipboard-sanitized-write', 'fullscreen']);
const HEADER_H = 30; // barre du tiroir : nom de l'appli, recharger, fermer
const HEIGHT = 540; // taille par défaut, en 16:9 ; ses bords se tirent pour la changer

// Une vue par appli, commune à toutes les fenêtres (deux WhatsApp Web ouverts se gêneraient) :
// { view, unread, w : la fenêtre Zenith où elle est affichée }.
const apps = {};
const sessions = {};

const used = () => (state.settings.data.messengers = state.settings.data.messengers || []);
const pinned = () => (state.settings.data.pinnedApps = state.settings.data.pinnedApps || []).filter(M.isMessenger);

// Zoom de chaque appli (niveau Chromium, 0 = 100 %), gardé dans les réglages.
const zooms = () => (state.settings.data.appZoom = state.settings.data.appZoom || {});
const MIN_ZOOM = Math.log(0.25) / Math.log(1.2); // 25 %
const MAX_ZOOM = Math.log(3) / Math.log(1.2); // 300 %

function applyZoom(id) {
  const entry = apps[id];
  if (entry && !entry.view.webContents.isDestroyed()) entry.view.webContents.setZoomLevel(zooms()[id] || 0);
}

// delta : +0.5 / -0.5 comme pour les onglets ; reset : retour à 100 %.
function zoom(id, delta, reset = false) {
  const level = reset ? 0 : Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, (zooms()[id] || 0) + delta));
  if (level) zooms()[id] = level;
  else delete zooms()[id];
  state.settings.save();
  applyZoom(id);
  if (state.drawer && state.drawer.id === id) sendHeader(state.drawer);
}

const zoomPercent = (id) => Math.round(100 * 1.2 ** (zooms()[id] || 0));

function setupSession(id) {
  if (sessions[id]) return sessions[id];
  // Session des onglets : elle garde leurs autorisations et leurs téléchargements.
  if (!M.MESSENGERS[id].partition) return (sessions[id] = state.ses);
  const ses = session.fromPartition(M.MESSENGERS[id].partition);
  // WhatsApp Web refuse les navigateurs qu'il ne reconnaît pas : celui d'un Chrome ordinaire.
  ses.setUserAgent(app.userAgentFallback);
  const ok = (perm, url) => ALLOWED.has(perm) && M.isOwnUrl(id, url);
  ses.setPermissionRequestHandler((wc, perm, cb, d) => cb(ok(perm, d.requestingUrl || wc.getURL())));
  ses.setPermissionCheckHandler((wc, perm, origin) => ok(perm, origin));
  dl.setupDownloads(ses);
  sessions[id] = ses;
  return ses;
}

// Un lien vers un autre site s'ouvre dans un onglet de la fenêtre de l'appli.
function openInTab(entry, url) {
  if (!/^https?:/i.test(url)) return;
  state.inWindow(entry.w || state.current(), () => {
    tabList.createTab({ url });
    ui.sendState();
  });
}

// Temps pendant lequel une baisse des non-lus doit tenir avant de s'afficher.
const UNREAD_SETTLE_MS = 3000;

function ensure(id) {
  if (apps[id]) return apps[id];
  const view = new WebContentsView({ webPreferences: { session: setupSession(id), preload: path.join(__dirname, 'messenger-preload.js'), sandbox: true, contextIsolation: true, backgroundThrottling: false } });
  view.setBackgroundColor('#ffffff');
  const entry = { view, unread: 0, w: null };
  apps[id] = entry;
  const wc = view.webContents;
  // Zoom : Ctrl+molette, Ctrl + / - / 0, ou les boutons du tiroir.
  wc.on('did-navigate', () => applyZoom(id));
  wc.on('zoom-changed', (e, dir) => zoom(id, dir === 'in' ? 0.5 : -0.5));
  wc.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown' || !(input.control || input.meta) || input.alt) return;
    const delta = { '=': 0.5, '+': 0.5, '-': -0.5, 0: 0 }[input.key];
    if (delta === undefined) return;
    e.preventDefault();
    zoom(id, delta, delta === 0);
  });
  // Pour attirer l'oeil, les sites font clignoter leur titre (« (3) WhatsApp » / « Nouveau message »)
  // et la pastille clignotait avec : une hausse s'affiche tout de suite, une baisse seulement si le
  // titre la garde quelques secondes.
  let settle = null;
  const setUnread = (n) => {
    if (n === entry.unread) return;
    entry.unread = n;
    changed();
  };
  wc.on('page-title-updated', (e, title) => {
    const n = M.unreadFromTitle(title);
    clearTimeout(settle);
    if (M.unreadRank(n) > M.unreadRank(entry.unread)) setUnread(n);
    else settle = setTimeout(() => setUnread(n), UNREAD_SETTLE_MS);
  });
  wc.setWindowOpenHandler(({ url }) => {
    // Un autre compte (Gmail : /mail/u/1/) : dans l'appli, pas dans une popup.
    if (M.isAccountPage(id, url)) {
      wc.loadURL(url);
      return { action: 'deny' };
    }
    // La fenêtre de connexion Google s'ouvre vide (about:blank) puis va sur accounts.google.com :
    // elle doit s'ouvrir, dans la session de l'appli, au-dessus du tiroir.
    if (url === 'about:blank' || M.isOwnUrl(id, url, wc.getURL())) {
      const parent = state.drawer && !state.drawer.win.isDestroyed() ? state.drawer.win : undefined;
      return { action: 'allow', overrideBrowserWindowOptions: { parent, width: 520, height: 680, autoHideMenuBar: true } };
    }
    openInTab(entry, url);
    return { action: 'deny' };
  });
  // Fenêtre de connexion Google (Messages) : ouverte par la page puis envoyée vers accounts.google.com.
  // Chromium garde alors l'user-agent Chrome dans la page (navigator.userAgent) alors que l'en-tête dit
  // Firefox : Google répond « Ce navigateur ou cette application ne sont peut-être pas sécurisés ».
  // On relance ce chargement depuis Zenith, avec l'user-agent Firefox, sans perdre le lien avec Messages.
  wc.on('did-create-window', (win, { url }) => {
    const pw = win.webContents;
    let relaunched = false;
    const relaunch = (target) => {
      relaunched = true;
      pw.loadURL(target, { userAgent: googleLogin.firefoxUserAgent(), httpReferrer: wc.getURL() });
    };
    if (googleLogin.isGoogleLogin(url)) relaunch(url);
    // Connexion finie (compte ajouté) : la popup passée par accounts.google.com arrive sur l'appli ;
    // c'est l'appli qui l'affiche, sinon le nouveau compte disparaissait avec la popup.
    let login = googleLogin.isGoogleLogin(url);
    pw.on('did-navigate', (e, to) => {
      if (googleLogin.isGoogleLogin(to)) login = true;
      if (!login || !M.isAppPage(id, to) || win.isDestroyed()) return;
      wc.loadURL(to);
      win.close();
    });
    pw.on('will-navigate', (e) => {
      if (relaunched || !googleLogin.isGoogleLogin(e.url)) return;
      e.preventDefault();
      relaunch(e.url);
    });
  });
  wc.on('will-navigate', (e) => {
    if (M.isOwnUrl(id, e.url, wc.getURL())) return;
    e.preventDefault();
    openInTab(entry, e.url);
  });
  // Page arrêtée (plantage, mémoire) : rechargée plutôt que laissée blanche.
  wc.on('render-process-gone', (e, d) => {
    if (d.reason !== 'clean-exit') setTimeout(() => !wc.isDestroyed() && wc.reload(), 1000);
  });
  // Pas de réseau, site en panne… : la page d'erreur de Zenith plutôt qu'un tiroir blanc.
  require('../page/net-error').watchLoadErrors(wc);
  wc.loadURL(M.MESSENGERS[id].url);
  return entry;
}

// Pastilles de la barre et tiroir des applis à jour dans toutes les fenêtres.
function changed() {
  ui.sendStateAll();
  for (const w of state.allWindows()) state.inWindow(w, () => require('../panels/panels').sendPanel('apps'));
}

// ------------------------------------------------ le tiroir de discussion

// Taille choisie à la souris pour chaque appli, séparément ; gardée jusqu'au redémarrage de Zenith.
const sizes = {};

// Posée sur la barre du bas, au-dessus de son icône, sans dépasser sous les onglets.
// Taille choisie à la souris pour cette appli, sinon 16:9.
// Plein écran (bouton ⛶ du tiroir) : toute la fenêtre entre la barre des onglets et la barre du bas,
// seulement tant que l'appli reste ouverte (d.full).
function drawerBounds(d, x) {
  const b = state.win.getContentBounds();
  if (d.full) return { x: b.x, y: b.y + 48, width: b.width, height: Math.max(200, b.height - 48 - 28) };
  const size = sizes[d.id] || { width: Math.round((HEIGHT * 16) / 9), height: HEIGHT };
  const width = Math.max(300, Math.min(size.width, b.width - 16));
  const bottom = b.y + b.height - 32;
  const height = Math.max(200, Math.min(size.height, bottom - (b.y + 56)));
  const right = Number.isFinite(x) ? b.x + Math.round(x) : b.x + b.width - 16;
  const left = Math.max(b.x + 8, Math.min(right - width, b.x + b.width - width - 8));
  return { x: left, y: bottom - height, width, height };
}

function fitView(d) {
  const entry = apps[d.id];
  if (!entry || entry.w !== state.current() || d.win.isDestroyed()) return;
  const [width, height] = d.win.getContentSize();
  entry.view.setBounds({ x: 0, y: HEADER_H, width, height: Math.max(0, height - HEADER_H) });
}

function sendHeader(d) {
  if (d.win.isDestroyed()) return;
  const full = !!d.full;
  d.win.webContents.send('panel:data', {
    id: d.id,
    name: M.MESSENGERS[d.id].name,
    full,
    fullLabel: full ? t('Réduire') : t('Plein écran'),
    reload: t('Recharger'),
    close: t('Fermer (même icône ou « {cmd} »)', { cmd: d.id }),
    zoom: `${zoomPercent(d.id)} %`,
    zoomIn: t('Zoom avant (Ctrl+molette, Ctrl++)'),
    zoomOut: t('Zoom arrière (Ctrl+molette, Ctrl+-)'),
    zoomReset: t('Taille normale (Ctrl+0)'),
  });
}

// Retire la vue de la fenêtre où elle est affichée, sans la détruire : l'appli reste connectée.
function detach(entry) {
  const w = entry.w;
  if (!w) return;
  entry.w = null;
  const d = w.drawer;
  if (d && apps[d.id] === entry && !d.win.isDestroyed()) d.win.contentView.removeChildView(entry.view);
}

function open(id, x) {
  const entry = ensure(id);
  // Déjà affichée dans une autre fenêtre : elle la quitte.
  if (entry.w && entry.w !== state.current()) {
    const other = entry.w;
    state.inWindow(other, close);
  }
  let d = state.drawer;
  // Une autre appli prend le tiroir : celle d'avant est fermée, son plein écran s'arrête.
  if (d && d.id !== id) {
    detach(apps[d.id]);
    d.id = id;
    d.full = false;
    d.win.setResizable(true);
  }
  if (Number.isFinite(x)) state.drawerX = x;
  if (!d) {
    const win = popupWindow('drawer.html', { ...drawerBounds({ id, full: false }, state.drawerX), resizable: true, minWidth: 300, minHeight: 200 });
    d = { id, win, full: false };
    state.drawer = d;
    const own = state.current();
    win.webContents.on('did-finish-load', () => sendHeader(d));
    win.once('ready-to-show', () => win.show());
    // Fenêtre fermée (Zenith qui se ferme) : l'appli la quitte avant, pour ne pas être détruite.
    win.on('close', () => {
      const e = apps[d.id];
      if (e && e.w === own) detach(e);
      if (own.drawer === d) own.drawer = null;
      state.inWindow(own, ui.sendState);
    });
    // Clic ailleurs dans la fenêtre Zenith : le tiroir se ferme. Le clic sur l'icône qui suit
    // ne doit pas le rouvrir aussitôt (voir toggle).
    const outside = () => {
      // Juste après l'ouverture, la fenêtre peut reprendre la main (popup des applis refermé) : pas un clic.
      if (own.drawer !== d || !win.isVisible() || Date.now() - d.openedAt < 600) return;
      const id = d.id;
      closedByClick = { id, at: Date.now() };
      // Fermé un peu après : le clic va au bout (onglet, lien, bouton) sans que l'interface
      // soit redessinée ni le clavier déplacé entre l'appui et le relâchement.
      setTimeout(() => {
        if (own.drawer === d && d.id === id) state.inWindow(own, () => close(false));
      }, 250);
    };
    own.win.on('focus', outside);
    win.on('closed', () => !own.win.isDestroyed() && own.win.removeListener('focus', outside));
    win.on('resize', () => fitView(d));
    // Seulement quand on tire un bord (pas pour les setBounds de Zenith) : la taille est gardée.
    win.on('will-resize', (e, nb) => {
      if (!d.full) sizes[d.id] = { width: nb.width, height: nb.height };
    });
  } else {
    d.win.setBounds(drawerBounds(d, state.drawerX));
    sendHeader(d);
  }
  d.openedAt = Date.now();
  entry.w = state.current();
  d.win.contentView.addChildView(entry.view);
  fitView(d);
  if (d.win.isVisible()) entry.view.webContents.focus();
  else d.win.once('show', () => !entry.view.webContents.isDestroyed() && entry.view.webContents.focus());
  // Ouverte une fois, l'appli se charge aux lancements suivants pour les notifications et les pastilles.
  if (!used().includes(id)) {
    used().push(id);
    state.settings.save();
  }
  ui.sendState();
}

// refocus : le clavier revient à la page ou au terminal (pas après un clic ailleurs, qui l'a déjà placé).
function close(refocus = true) {
  const d = state.drawer;
  if (!d) return;
  if (apps[d.id]) detach(apps[d.id]);
  state.drawer = null;
  if (!d.win.isDestroyed()) d.win.close();
  const tab = tabList.activeTab();
  if (!refocus);
  else if (tab && tab.view && !tab.screen) tab.view.webContents.focus();
  else output.focusTerminal();
  ui.sendState();
}

// Dernier tiroir fermé par un clic dans la fenêtre : { id, at }.
let closedByClick = null;

function toggle(id, x) {
  if (!M.isMessenger(id)) return;
  const c = closedByClick;
  closedByClick = null;
  if (c && c.id === id && Date.now() - c.at < 500) return;
  if (state.drawer && state.drawer.id === id) close();
  else open(id, x);
}

// Appelé par ui.layout (fenêtre déplacée, redimensionnée, vidéo en plein écran).
function layoutDrawer() {
  const d = state.drawer;
  if (!d || d.win.isDestroyed()) return;
  if (state.fullTab) {
    if (d.win.isVisible()) d.win.hide();
    return;
  }
  d.win.setBounds(drawerBounds(d, state.drawerX));
  if (!d.win.isVisible()) d.win.showInactive();
  fitView(d);
}

const isDrawer = (wc) => !!state.drawer && !state.drawer.win.isDestroyed() && state.drawer.win.webContents === wc;

function drawerAction(action) {
  const d = state.drawer;
  if (!d) return;
  if (action === 'close') close();
  else if (action === 'reload' && apps[d.id]) apps[d.id].view.webContents.reload();
  else if (action === 'zoom-in') zoom(d.id, 0.5);
  else if (action === 'zoom-out') zoom(d.id, -0.5);
  else if (action === 'zoom-reset') zoom(d.id, 0, true);
  else if (action === 'full') {
    d.full = !d.full;
    d.win.setResizable(!d.full);
    d.win.setBounds(drawerBounds(d, state.drawerX));
    fitView(d);
    sendHeader(d);
  }
}

// ------------------------------------------------ épingler, recharger, fermer

function pin(id, index) {
  if (!M.isMessenger(id)) return;
  state.settings.data.pinnedApps = M.pinAt(pinned(), id, index);
  state.settings.save();
  changed();
}

function unpin(id) {
  state.settings.data.pinnedApps = pinned().filter((x) => x !== id);
  state.settings.save();
  changed();
}

// « Fermer l'appli » : la vue est détruite (mémoire libérée) et l'appli ne se charge plus au lancement.
// La session reste : on la retrouve connectée en la rouvrant.
function quit(id) {
  const entry = apps[id];
  if (entry) {
    if (entry.w) state.inWindow(entry.w, close);
    delete apps[id];
    entry.view.webContents.close();
  }
  state.settings.data.messengers = used().filter((x) => x !== id);
  state.settings.save();
  changed();
}

function reload(id) {
  if (apps[id]) apps[id].view.webContents.reload();
  else ensure(id);
}

// Clic droit sur une appli (barre du bas ou tiroir des applis).
function appMenu(id, popupWin) {
  if (!M.isMessenger(id)) return;
  const isPinned = pinned().includes(id);
  const w = state.current();
  const inW = (fn) => () => state.inWindow(w, fn);
  Menu.buildFromTemplate([
    { label: t('Ouvrir'), click: inW(() => {
      if (state.panel && state.panel.kind === 'apps' && !state.panel.win.isDestroyed()) state.panel.win.close();
      if (!state.drawer || state.drawer.id !== id) state.win.webContents.send('ui:messenger', id);
    }) },
    isPinned ? { label: t('Désépingler'), click: inW(() => unpin(id)) } : { label: t('Épingler à la barre'), click: inW(() => pin(id)) },
    { type: 'separator' },
    { label: t('Recharger'), click: inW(() => reload(id)) },
    { label: t('Fermer l\'appli (libère la mémoire)'), enabled: !!apps[id], click: inW(() => quit(id)) },
  ]).popup({ window: popupWin || state.win });
}

// ------------------------------------------------ le tiroir des applis (flèche de la barre du bas)

// Ordre des applis dans le tiroir : celui choisi en les glissant, les nouvelles à la fin.
function appOrder() {
  const saved = (state.settings.data.appOrder || []).filter(M.isMessenger);
  return [...saved, ...Object.keys(M.MESSENGERS).filter((id) => !saved.includes(id))];
}

function trayData() {
  const list = appOrder().map((id) => ({ id, name: M.MESSENGERS[id].name, unread: apps[id] ? apps[id].unread : 0, pinned: pinned().includes(id), open: !!(state.drawer && state.drawer.id === id) }));
  const total = list.reduce((n, a) => n + Math.max(0, a.unread), 0);
  return {
    title: t('applis'),
    total: total ? t('{n} non lus', { n: total }) : '',
    pinnedLabel: t('épinglée'),
    list,
  };
}

// Glisser une appli du tiroir vers la barre du bas : l'interface montre la place, puis l'épingle.
function overBar(sx, sy) {
  const b = state.win.getContentBounds();
  const x = sx - b.x;
  const y = sy - b.y;
  return x >= 0 && x <= b.width && y >= b.height - 40 && y <= b.height + 8 ? x : null;
}

async function trayAction(action, arg) {
  const id = arg && arg.id;
  if (!M.isMessenger(id)) return;
  if (action === 'open') {
    if (state.panel && !state.panel.win.isDestroyed()) state.panel.win.close();
    return toggle(id, state.drawerX);
  }
  if (action === 'menu') return appMenu(id, state.panel && state.panel.win);
  // Tuiles glissées entre elles : le nouvel ordre est gardé.
  if (action === 'order' && Array.isArray(arg.ids)) {
    state.settings.data.appOrder = arg.ids.filter(M.isMessenger);
    state.settings.save();
    return changed();
  }
  if (action === 'drag' || action === 'drop') {
    const x = Number.isFinite(arg.sx) && Number.isFinite(arg.sy) ? overBar(arg.sx, arg.sy) : null;
    const wc = state.win.webContents;
    if (action === 'drag') return wc.send('ui:apps-hover', x === null ? null : { id, x });
    wc.send('ui:apps-hover', null);
    if (x !== null) wc.send('ui:apps-drop', { id, x });
  }
}

// ------------------------------------------------ fenêtres, lancement, état

// Fenêtre Zenith qui se ferme : l'appli quitte son tiroir sans être détruite.
function windowClosing(w) {
  state.inWindow(w, () => {
    if (state.drawer) close();
  });
}

// Au lancement : les applis déjà ouvertes une fois tournent en fond (notifications, pastilles).
function preload() {
  for (const id of used()) if (M.isMessenger(id)) ensure(id);
}

function messengerState() {
  return {
    open: state.drawer ? state.drawer.id : null,
    trayOpen: !!(state.panel && state.panel.kind === 'apps'),
    pinned: pinned(),
    apps: Object.keys(M.MESSENGERS).map((id) => ({ id, name: M.MESSENGERS[id].name, unread: apps[id] ? apps[id].unread : 0 })),
  };
}

// whatsapp | messages | discord [pin | unpin | reload | close]
function messengerCommand(id, args, say) {
  const name = M.MESSENGERS[id].name;
  const sub = (args[0] || '').toLowerCase();
  if (sub === 'pin') {
    pin(id);
    say(t('  ✓ {name} épinglé dans la barre du bas', { name }), 'ok');
  } else if (sub === 'unpin') {
    unpin(id);
    say(t('  ✓ {name} retiré de la barre du bas (toujours dans le tiroir des applis, flèche ⌃)', { name }), 'ok');
  } else if (sub === 'reload') {
    reload(id);
    say(t('  {name} rechargé', { name }), 'dim');
  } else if (sub === 'zoom') {
    const v = (args[1] || '').replace('%', '');
    if (v === '+' || v === '-') zoom(id, v === '+' ? 0.5 : -0.5);
    else if (/^\d+$/.test(v) && Number(v) >= 25 && Number(v) <= 300) zoom(id, Math.log(Number(v) / 100) / Math.log(1.2) - (zooms()[id] || 0));
    else if (v === '' || v === '0' || v === 'reset') zoom(id, 0, !!v);
    else return say(t('  zoom + | - | reset | 25 à 300'), 'err');
    say(t('  {name} : zoom {zoom} %', { name, zoom: zoomPercent(id) }), 'ok');
  } else if (sub === 'close') {
    quit(id);
    say(t('  {name} fermé : il ne se charge plus au lancement, « {cmd} » le rouvre', { name, cmd: id }), 'dim');
  } else {
    // L'interface sait où est son icône (ou la flèche) : elle ouvre le tiroir au-dessus.
    if (state.drawer && state.drawer.id === id) close();
    else {
      state.win.webContents.send('ui:messenger', id);
      say(t('  {name} ouvert ; « {cmd} » ou son icône le referme', { name, cmd: id }), 'dim');
    }
  }
}

Object.assign(module.exports, { toggle, open, close, pin, unpin, appMenu, layoutDrawer, isDrawer, drawerAction, trayData, trayAction, windowClosing, preload, messengerState, messengerCommand });
