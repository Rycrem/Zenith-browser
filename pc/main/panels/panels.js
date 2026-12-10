'use strict';

const { app, shell, clipboard, BrowserWindow } = require('electron');
const { t } = require('../../../commons/i18n');
const fav = require('../../../commons/favorites');
const state = require('../state');
const ui = require('../window/ui');
const tabList = require('../tabs/tabs');
const extPopup = require('../extensions/popup');
const navigation = require('../tabs/navigation');
const output = require('../terminal/output');
const favs = require('../favorites/favorites');
const dl = require('../downloads/downloads');
const audio = require('../audio/audio');
const panelData = require('./panel-data');
const mobile = require('../page/mobile');
const messengers = require('../messengers/messengers');
const { popupWindow } = require('./popup-window');

let panelClosed = { kind: null, at: 0 };

function sendPanel(kind) {
  if (!state.panel || state.panel.kind !== kind || state.panel.win.isDestroyed()) return;
  state.panel.win.webContents.send('panel:data', panelData.PANELS[kind].data(state.panel.opts));
  for (const s of state.panel.subs) if (!s.win.isDestroyed()) s.win.webContents.send('panel:data', panelData.PANELS[kind].data(s.opts));
}

// ------------------------------------------------ sous-dossiers des favoris, collés sur le côté

// Ferme les listes de sous-dossiers à partir du niveau level (0 : toutes).
function closeSubs(p, level) {
  while (p.subs.length > level) {
    const s = p.subs.pop();
    if (!s.win.isDestroyed()) s.win.close();
  }
}

// La popup et ses sous-dossiers comptent comme une seule : le focus peut passer de l'une à l'autre.
function closeOnBlur(p) {
  setTimeout(() => {
    if (p.win.isDestroyed() || dl.isDragging()) return;
    const f = BrowserWindow.getFocusedWindow();
    if (f && (f === p.win || p.subs.some((s) => s.win === f))) return;
    p.win.close();
  }, 0);
}

// Sous-dossier path ouvert depuis la liste from (popup ou sous-dossier), sur sa ligne (top : son
// haut dans cette liste) : une liste collée à droite de from, à gauche s'il n'y a pas la place.
const SUB_WIDTH = 300;
function openSub(from, path, top) {
  const p = state.panel;
  const node = fav.getNode(state.favorites.data.tree, path);
  if (!p || node === null || node.type !== 'folder') return;
  const level = from === p ? 0 : from.level;
  const open = p.subs[level];
  if (open && open.opts.folder === path && !open.win.isDestroyed()) return void closeSubs(p, level + 1);
  closeSubs(p, level);
  const fb = from.win.getBounds();
  const b = state.win.getContentBounds();
  const x = fb.x + fb.width + SUB_WIDTH <= b.x + b.width ? fb.x + fb.width - 1 : fb.x - SUB_WIDTH + 1;
  const place = (height) => ({ x, y: Math.max(b.y, Math.min(fb.y + Math.round(top) - 6, b.y + b.height - 28 - height)), width: SUB_WIDTH, height });
  const w = popupWindow('favorites.html', place(120));
  const entry = { kind: 'fav', win: w, place, level: level + 1, opts: { folder: path, sub: true } };
  p.subs.push(entry);
  w.webContents.once('did-finish-load', () => w.webContents.send('panel:data', panelData.PANELS.fav.data(entry.opts)));
  w.once('ready-to-show', () => w.showInactive());
  w.on('blur', () => closeOnBlur(p));
  w.webContents.on('before-input-event', (e, input) => {
    if (input.key === 'Escape') p.win.close();
  });
}

const sendDl = () => {
  sendPanel('dl');
  sendPanel('dlnew');
};

// Ouvre la popup au-dessus de son bouton de la barre du bas, ou la ferme.
// x : bord droit du bouton (téléchargements, à droite) ou bord gauche (favoris, à gauche).
// opts (favoris) : { folder } un dossier de la barre, { more } les favoris qui n'y tiennent pas,
// { search } la recherche (loupe). hover : ouverte par la souris restée sur le dossier ; sans
// prendre le focus, et déjà ouverte elle reste.
function togglePanel(kind, x, opts, hover = false) {
  const key = kind + JSON.stringify(opts || null);
  if (state.panel && !state.panel.win.isDestroyed()) {
    const same = state.panel.key === key;
    // Déjà ouverte par le survol : le clic (ou le survol) la garde ouverte, un second clic la ferme.
    if (same && (hover || state.panel.hover)) {
      state.panel.hover = false;
      return void favLeave(false);
    }
    state.panel.win.close();
    if (same) return;
  }
  // Le clic sur le bouton fait d'abord perdre le focus à la popup, qui se ferme : ce clic ne la rouvre pas.
  if (panelClosed.kind === key && Date.now() - panelClosed.at < 300) return;
  const { file, width } = panelData.PANELS[kind];
  const win = state.win;
  const place = (height) => {
    const b = win.getContentBounds();
    // Le mode mobile s'ouvre en haut à gauche de la fenêtre, sous les onglets.
    if (kind === 'mobile') return { x: b.x + 8, y: b.y + 48, width, height };
    // Le certificat s'ouvre sous son bouton, dans la barre d'adresse.
    if (kind === 'cert') return { x: Math.max(b.x, Math.min(b.x + Math.round(x || 0), b.x + b.width - width)), y: b.y + Math.round((opts && opts.y) || 48), width, height };
    let left;
    if (kind === 'fav') left = b.x + (x !== undefined ? Math.round(x) : 0);
    else left = x !== undefined ? b.x + Math.round(x) - width : b.x + b.width - width - 16;
    return { x: Math.max(b.x, Math.min(left, b.x + b.width - width)), y: b.y + b.height - height - 28, width, height };
  };
  const pw = popupWindow(file, place(160));
  const panel = { kind, key, opts, hover, win: pw, place, subs: [] };
  state.panel = panel;
  pw.webContents.once('did-finish-load', () => sendPanel(kind));
  pw.once('ready-to-show', () => (hover ? pw.showInactive() : pw.show()));
  pw.on('blur', () => closeOnBlur(panel));
  pw.on('closed', () => {
    closeSubs(panel, 0);
    panelClosed = { kind: key, at: Date.now() };
    if (state.panel && state.panel.win === pw) state.panel = null;
    if (kind === 'apps') ui.sendState(); // la flèche se retourne
  });
  if (kind === 'apps') ui.sendState();
  pw.webContents.on('before-input-event', (e, input) => {
    if (input.key === 'Escape') pw.close();
  });
}

// Liste d'un dossier de la barre des favoris (ou de ») : elle se ferme quand la souris l'a quittée
// (ou a quitté le dossier sans y entrer) depuis FAV_LEAVE_MS. leaving false : la souris est revenue.
const FAV_LEAVE_MS = 700;
function favLeave(leaving) {
  const p = state.panel;
  if (!p || p.kind !== 'fav' || !p.opts || p.opts.search || p.win.isDestroyed()) return;
  clearTimeout(p.leaveTimer);
  if (leaving) p.leaveTimer = setTimeout(() => !p.win.isDestroyed() && p.win.close(), FAV_LEAVE_MS);
}

// Actions demandées par une popup : seulement celles de son type, sur ses propres données.
// from : la liste qui demande (la popup, ou un de ses sous-dossiers).
async function panelAction(kind, action, arg, from = state.panel) {
  if (kind === 'dl' || kind === 'dlnew') {
    if (action === 'dir') return void shell.openPath(app.getPath('downloads'));
    const d = Number.isInteger(arg) ? state.downloads[arg] : null;
    if (!d) return;
    if (action === 'folder') {
      if (state.panel && !state.panel.win.isDestroyed()) state.panel.win.close();
      dl.showInFolder(d.path);
    }
    else if (action === 'cancel' && d.state === 'progressing') dl.cancelDownload(d);
    else if (action === 'remove' && d.state !== 'progressing') dl.removeDownload(d);
    else if (action === 'trash' && d.state !== 'progressing') {
      try {
        await dl.trashDownload(d);
      } catch (err) {
        output.print([{ t: `  ${err.message}`, c: 'err' }]);
      }
    }
    else if (action === 'open' && d.state === 'completed') {
      const err = await shell.openPath(d.path);
      if (err) output.print([{ t: `  ${err}`, c: 'err' }]);
    }
  } else if (kind === 'audio') {
    const v = arg && Number(arg.volume);
    if (action === 'global' && Number.isFinite(v)) return audio.setGlobalVolume(v);
    if (action === 'muteAll') return audio.setMuteAll(!state.settings.data.muteAll);
    const tab = arg && tabList.getTab(arg.id);
    if (!tab || !tab.view) return;
    if (action === 'mute') audio.setMuted(tab, !audio.isMuted(tab));
    else if (action === 'toggle') await audio.togglePlay(tab);
    else if (action === 'volume' && Number.isFinite(v)) {
      tab.volume = Math.min(1, Math.max(0, Math.round(v * 100) / 100));
      audio.applyVolume(tab);
      audio.audioChanged();
    } else if (action === 'show') {
      tabList.selectTab(tab);
      if (state.panel && !state.panel.win.isDestroyed()) state.panel.win.close();
    }
  } else if (kind === 'ext') {
    const n = Number(arg && arg.n);
    if (!state.exts.summary()[n - 1]) return;
    if (action === 'pin') state.exts.pin(n);
    else if (action === 'toggle') await state.exts.setEnabled(n, !state.exts.get(n).enabled);
    else if (action === 'open') {
      if (state.panel && !state.panel.win.isDestroyed()) state.panel.win.close();
      return extPopup.openExtPopup(n);
    }
    ui.sendState();
    sendPanel('ext');
  } else if (kind === 'apps') {
    await messengers.trayAction(action, arg);
  } else if (kind === 'cert') {
    if (state.panel && !state.panel.win.isDestroyed()) state.panel.win.close();
    await require('../security/certificates').certAction(tabList.activeTab(), action);
  } else if (kind === 'mobile') {
    const list = mobile.allDevices();
    if (action === 'set' && arg && list[arg.i]) mobile.setMobile(list[arg.i]);
    else if (action === 'off') mobile.setMobile(null);
    else if (action === 'custom' && arg) {
      const width = Math.round(Number(arg.width));
      const height = Math.round(Number(arg.height));
      if (!(width >= 200 && width <= 4000 && height >= 200 && height <= 4000)) return;
      const name = String(arg.name || '').trim().slice(0, 40) || `${width} × ${height}`;
      if (arg.save) mobile.saveCustom(name, width, height);
      mobile.setMobile(mobile.allDevices().find((d) => d.custom && d.name === name && d.width === width) || { name, width, height, dpr: 2, os: 'android', custom: true });
    } else if (action === 'remove' && arg && typeof arg.name === 'string') {
      mobile.removeCustom(arg.name);
      if (state.mobile && state.mobile.custom && state.mobile.name === arg.name) mobile.setMobile(null);
    }
    sendPanel('mobile');
  } else if (kind === 'fav' && action === 'sub' && arg && typeof arg.path === 'string' && Number.isFinite(arg.top)) {
    openSub(from, arg.path, arg.top);
  } else if (kind === 'fav' && action === 'unsub' && state.panel) {
    closeSubs(state.panel, from === state.panel ? 0 : from.level);
  } else if (kind === 'fav' && (action === 'leave' || action === 'stay')) {
    favLeave(action === 'leave');
  } else if (kind === 'fav' && action === 'manage') {
    // « Gérer les favoris… » : la popup complète, au début de la barre.
    if (state.panel && !state.panel.win.isDestroyed()) state.panel.win.close();
    panelClosed = { kind: null, at: 0 };
    togglePanel('fav', 0);
  } else if (kind === 'fav' && action === 'open' && arg && typeof arg.url === 'string') {
    // Seulement une adresse qui est bien dans les favoris.
    if (!fav.allLinks(state.favorites.data.tree).some((l) => l.url === arg.url)) return;
    if (state.panel && state.panel.kind === 'fav' && !state.panel.win.isDestroyed()) state.panel.win.close();
    if (arg.newTab) tabList.createTab({ url: arg.url, background: true, opener: tabList.activeTab() });
    else navigation.navigate(tabList.activeTab(), arg.url);
  } else if (kind === 'fav' && ['copy', 'remove', 'edit'].includes(action) && arg && typeof arg.path === 'string') {
    // Clic droit sur un favori de la popup.
    const tree = state.favorites.data.tree;
    const node = fav.getNode(tree, arg.path);
    if (!node || node.type !== 'link') return;
    if (action === 'copy') return void clipboard.writeText(node.url);
    if (action === 'remove') fav.removeFavorite(tree, arg.path);
    else {
      const url = String(arg.url || '');
      if (!/^(https?|file):/i.test(url)) throw new Error(t('adresse invalide : {url}', { url }));
      const name = String(arg.name || '');
      if (name && name !== node.name) fav.renameFavorite(tree, arg.path, name);
      node.url = url;
    }
    favs.saveFavorites();
  } else if (kind === 'fav' && action === 'move' && arg && typeof arg.src === 'string' && typeof arg.target === 'string' && ['before', 'after', 'into'].includes(arg.where)) {
    try {
      fav.reorderFavorite(state.favorites.data.tree, arg.src, arg.target, arg.where);
    } catch (err) {
      sendPanel('fav'); // remet l'arbre tel qu'il était
      return;
    }
    favs.saveFavorites();
  }
}

Object.assign(module.exports, { sendPanel, sendDl, togglePanel, panelAction, favLeave });
