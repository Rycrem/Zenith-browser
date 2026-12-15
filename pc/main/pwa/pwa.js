'use strict';

const { app, BrowserWindow, nativeImage, shell } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { t } = require('../../../commons/i18n');
const state = require('../state');
const ui = require('../window/ui');
const { parseManifest } = require('../../../commons/pwa');

// Sites installables comme une appli (PWA) : comme Chrome, il faut un manifeste avec un nom,
// une icône et un affichage d'appli. Installée, l'appli s'ouvre dans sa propre fenêtre, sans
// onglets ni terminal, depuis un raccourci du Bureau et du menu Démarrer (Windows) ou « pwa n ».

const manifests = new Map(); // adresse du manifeste -> PWA lue (ou null)

const list = () => (state.settings.data.pwas = state.settings.data.pwas || []);
const dir = () => path.join(app.getPath('userData'), 'applis');
const idOf = (url) => crypto.createHash('sha1').update(url).digest('hex').slice(0, 10);
const inScope = (p, url) => typeof url === 'string' && url.startsWith(p.scope);
const installedFor = (tab) => list().find((p) => inScope(p, tab.url));

// Page chargée : son manifeste, s'il en a un, rend le bouton « Installer » visible.
async function detect(tab) {
  const wc = tab.view && tab.view.webContents;
  if (!wc || wc.isDestroyed() || tab.private || !/^https:/.test(tab.url)) return;
  const pageUrl = tab.url;
  let href = null;
  try {
    href = await wc.executeJavaScript('(document.querySelector(\'link[rel~="manifest"]\') || {}).href || null', true);
  } catch {}
  if (!href || !/^https:/.test(href)) return;
  if (!manifests.has(href)) {
    let pwa = null;
    try {
      const r = await wc.session.fetch(href, { credentials: 'include' });
      if (r.ok) pwa = parseManifest(await r.json(), href, pageUrl);
    } catch {}
    manifests.set(href, pwa);
  }
  if (tab.url !== pageUrl) return;
  tab.pwa = manifests.get(href);
  ui.sendState();
}

// Ce que montre la barre d'adresse : « Installer » si le site s'installe et ne l'est pas déjà.
const canInstall = (tab) => !!(tab.pwa && !tab.screen && !installedFor(tab));

// Icône PNG enveloppée dans un .ico (accepté par Windows depuis Vista), pour les raccourcis.
function icoFrom(png) {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(1, 4);
  head.writeUInt8(0, 6); // 0 : 256 px
  head.writeUInt8(0, 7);
  head.writeUInt16LE(1, 10);
  head.writeUInt16LE(32, 12);
  head.writeUInt32LE(png.length, 14);
  head.writeUInt32LE(22, 18);
  return Buffer.concat([head, png]);
}

function shortcutPaths(p) {
  const file = `${p.name.replace(/[\\/:*?"<>|]/g, '').trim() || p.id}.lnk`;
  return [
    path.join(app.getPath('desktop'), file),
    path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', file),
  ];
}

const appUserModelId = (p) => `io.github.rycrem.zenith.${p.id}`;

async function install(tab, say) {
  const info = tab.pwa;
  if (!info || installedFor(tab)) return;
  const p = { id: idOf(info.url), name: info.name, url: info.url, scope: info.scope };
  fs.mkdirSync(dir(), { recursive: true });
  try {
    const r = await tab.view.webContents.session.fetch(info.icon);
    const img = nativeImage.createFromBuffer(Buffer.from(await r.arrayBuffer()));
    if (!img.isEmpty()) {
      const png = img.resize({ width: 256, height: 256, quality: 'best' }).toPNG();
      fs.writeFileSync(path.join(dir(), `${p.id}.png`), png);
      fs.writeFileSync(path.join(dir(), `${p.id}.ico`), icoFrom(png));
      p.icon = true;
    }
  } catch {}
  if (process.platform === 'win32') {
    const args = `${app.isPackaged ? '' : `"${app.getAppPath()}" `}--zenith-app=${p.id}`;
    const ico = path.join(dir(), `${p.id}.ico`);
    for (const lnk of shortcutPaths(p)) {
      shell.writeShortcutLink(lnk, 'create', { target: process.execPath, args, description: p.name, appUserModelId: appUserModelId(p), ...(p.icon ? { icon: ico, iconIndex: 0 } : {}) });
    }
  }
  list().push(p);
  state.settings.save();
  say(process.platform === 'win32'
    ? t('  ✓ {name} est installée : raccourci sur le Bureau et dans le menu Démarrer (« pwa » pour la liste)', { name: p.name })
    : t('  ✓ {name} est installée : « pwa » pour la liste et l\'ouvrir', { name: p.name }), 'ok');
  openApp(p.id);
  ui.sendStateAll();
}

function uninstall(p) {
  state.settings.data.pwas = list().filter((x) => x !== p);
  state.settings.save();
  for (const f of [...(process.platform === 'win32' ? shortcutPaths(p) : []), path.join(dir(), `${p.id}.png`), path.join(dir(), `${p.id}.ico`)]) fs.rmSync(f, { force: true });
  ui.sendStateAll();
}

// Lien qui sort de l'appli : il s'ouvre dans un onglet de Zenith, dont la fenêtre se montre.
function openInZenith(url) {
  const w = state.allWindows().find((x) => x.win && !x.win.isDestroyed());
  if (!w) return;
  state.inWindow(w, () => {
    require('../tabs/tabs').createTab({ url });
    if (!state.win.isVisible()) state.win.show();
    if (state.win.isMinimized()) state.win.restore();
    state.win.focus();
  });
}

const appWindows = new Map(); // id de l'appli -> sa fenêtre

function openApp(id) {
  const p = list().find((x) => x.id === id);
  if (!p) return false;
  // Déjà ouverte (raccourci, recherche Windows, « pwa n ») : sa fenêtre revient au premier plan.
  const open = appWindows.get(id);
  if (open && !open.isDestroyed()) {
    if (open.isMinimized()) open.restore();
    open.show();
    open.focus();
    return true;
  }
  const png = path.join(dir(), `${p.id}.png`);
  const win = new BrowserWindow({
    width: 1100,
    height: 760,
    title: p.name,
    autoHideMenuBar: true,
    ...(fs.existsSync(png) ? { icon: nativeImage.createFromPath(png) } : {}),
    webPreferences: { session: state.ses, sandbox: true, contextIsolation: true },
  });
  // Sa propre icône dans la barre des tâches, à part de Zenith.
  if (process.platform === 'win32') win.setAppDetails({ appId: appUserModelId(p), appIconPath: path.join(dir(), `${p.id}.ico`), relaunchCommand: `"${process.execPath}" ${app.isPackaged ? '' : `"${app.getAppPath()}" `}--zenith-app=${p.id}`, relaunchDisplayName: p.name });
  appWindows.set(id, win);
  const wc = win.webContents;
  wc.setWindowOpenHandler(({ url, disposition }) => {
    if (disposition === 'new-window') return { action: 'allow' }; // connexion OAuth…
    openInZenith(url);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (e) => {
    if (inScope(p, e.url) || !/^https?:/.test(e.url)) return;
    e.preventDefault();
    openInZenith(e.url);
  });
  win.on('closed', () => {
    appWindows.delete(id);
    // Ouverte seule depuis son raccourci : Zenith (caché) se ferme avec elle.
    if (!appWindows.size && !state.allWindows().some((w) => w.win && !w.win.isDestroyed() && w.win.isVisible())) app.quit();
  });
  require('../page/net-error').watchLoadErrors(wc);
  win.loadURL(p.url);
  return true;
}

// « --zenith-app=id » : lancé depuis le raccourci d'une appli installée.
const appIdIn = (argv) => {
  const a = argv.find((x) => x.startsWith('--zenith-app='));
  return a ? a.slice(13) : null;
};

function pwaCommand(args, say) {
  const all = list();
  if (args[0] === 'rm') {
    const p = all[Number(args[1]) - 1];
    if (!p) throw new Error(t('numéro d\'appli inconnu (« pwa » pour la liste)'));
    uninstall(p);
    return say(t('  ✓ {name} désinstallée', { name: p.name }), 'ok');
  }
  if (args[0]) {
    if (!openApp((all[Number(args[0]) - 1] || {}).id)) throw new Error(t('numéro d\'appli inconnu (« pwa » pour la liste)'));
    return undefined;
  }
  if (!all.length) return say(t('  aucune appli installée : sur un site qui le permet, le bouton d\'installation apparaît à gauche de ☆ dans la barre d\'adresse'), 'dim');
  all.forEach((p, i) => say(`  [${i + 1}] ${p.name}  ${p.url}`));
  return say(t('  pwa n pour l\'ouvrir, pwa rm n pour la désinstaller'), 'dim');
}

Object.assign(module.exports, { detect, canInstall, install, openApp, appIdIn, pwaCommand });
