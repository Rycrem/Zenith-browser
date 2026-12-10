'use strict';

const { app, shell, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');
const { t } = require('../../../commons/i18n');
const state = require('../state');
const ui = require('../window/ui');
const tabList = require('../tabs/tabs');
const panels = require('../panels/panels');
const screens = require('../terminal/screens');
const output = require('../terminal/output');

function showDl(tab) {
  const rows = state.downloads.map((d, i) => ({ n: i + 1, name: d.name, state: d.state, received: d.received, total: d.total, path: d.path }));
  screens.setScreen(tab, { kind: 'dl', rows }, state.downloads.map((d) => ({ kind: 'dl', path: d.path })));
}

// Pendant le téléchargement, le fichier n'existe pas encore sous son nom (Chromium écrit un
// .crdownload) : showItemInFolder ne ferait rien, on ouvre alors le dossier.
function showInFolder(file) {
  if (fs.existsSync(file)) shell.showItemInFolder(file);
  else shell.openPath(path.dirname(file));
}

function setupDownloads(s = state.ses) {
  s.on('will-download', (e, item, wc) => state.inWindow(state.windowOf(wc), () => {
    // Enregistrement direct dans Téléchargements, sans boîte de dialogue.
    const dir = app.getPath('downloads');
    const parsed = path.parse(item.getFilename());
    let file = path.join(dir, parsed.base);
    for (let i = 1; fs.existsSync(file); i++) file = path.join(dir, `${parsed.name} (${i})${parsed.ext}`);
    item.setSavePath(file);
    const d = { name: path.basename(file), path: file, url: item.getURL(), state: 'progressing', received: 0, total: item.getTotalBytes(), item, startedAt: Date.now() };
    state.downloads.unshift(d);
    output.print([{ t: t('  ↓ téléchargement de {name} (dl ou Ctrl+J pour suivre)', { name: d.name }), c: 'dim' }]);
    ui.sendStateAll();
    panels.sendDl();
    // Il s'affiche seul au-dessus du bouton ↓ ; un clic ailleurs le ferme.
    if (!state.panel || state.panel.win.isDestroyed()) state.win.webContents.send('ui:panel', 'dlnew');
    // Lien ouvert dans un nouvel onglet qui n'a rien affiché d'autre que ce téléchargement :
    // l'onglet se ferme et l'on revient à la page d'où vient le lien.
    const from = state.allTabs().find((tb) => tb.view && tb.view.webContents === wc);
    if (from && from.openerId && !from.shownPage) {
      setImmediate(() => state.inWindow(state.windowOfTab(from), () => {
        if (!state.tabs.includes(from)) return;
        const shown = tabList.paneOf(from) >= 0;
        const opener = tabList.getTab(from.openerId);
        tabList.closeTab(from);
        if (shown && opener) tabList.selectTab(opener);
      }));
    }
    let last = { time: Date.now(), bytes: 0 };
    let refreshed = 0;
    item.on('updated', () => {
      d.received = item.getReceivedBytes();
      d.total = item.getTotalBytes();
      d.paused = item.isPaused();
      // Vitesse lissée, mesurée sur au moins une demi-seconde.
      const now = Date.now();
      if (now - last.time >= 500) {
        const speed = ((d.received - last.bytes) * 1000) / (now - last.time);
        d.speed = d.speed ? d.speed * 0.6 + speed * 0.4 : speed;
        last = { time: now, bytes: d.received };
      }
      // Le bouton ↓ de chaque fenêtre suit l'avancement.
      if (now - refreshed >= 250) {
        refreshed = now;
        panels.sendDl();
        ui.sendStateAll();
      }
    });
    item.once('done', (ev, done) => {
      d.state = done;
      d.received = item.getReceivedBytes();
      d.item = null;
      const msg = { completed: t('  ✓ {name} téléchargé', { name: d.name }), cancelled: t('  ✗ {name} annulé', { name: d.name }) }[done] || t('  ✗ {name} interrompu', { name: d.name });
      output.print([{ t: msg, c: done === 'completed' ? 'ok' : 'err' }]);
      const tab = tabList.activeTab();
      if (tab.screen && tab.screen.kind === 'dl') showDl(tab);
      ui.sendStateAll();
      panels.sendDl();
    });
  }));
}

function refresh() {
  const tab = tabList.activeTab();
  if (tab.screen && tab.screen.kind === 'dl') showDl(tab);
  ui.sendState();
  panels.sendDl();
}

// Arrête le téléchargement : Chromium supprime alors le fichier partiel (.crdownload).
function cancelDownload(d) {
  if (d.state !== 'progressing' || !d.item) throw new Error(t('ce téléchargement est déjà fini'));
  d.item.cancel();
}

// Retire un téléchargement fini de la liste ; le fichier reste dans Téléchargements.
function removeDownload(d) {
  if (d.state === 'progressing') throw new Error(t('téléchargement en cours : « dl cancel n » l\'arrête d\'abord'));
  state.downloads.splice(state.downloads.indexOf(d), 1);
  refresh();
}

// Envoie le fichier téléchargé dans la corbeille du système (récupérable) et le retire de la liste.
async function trashDownload(d) {
  if (d.state === 'progressing') throw new Error(t('téléchargement en cours : « dl cancel n » l\'arrête d\'abord'));
  if (fs.existsSync(d.path)) await shell.trashItem(d.path);
  removeDownload(d);
}

// Fichier glissé hors de Zenith (Explorateur, bureau, champ d'envoi d'un site) : le système en pose
// une copie là où on le lâche. Le glissement doit partir tout de suite, d'où l'icône de Zenith.
// Pendant ce temps la popup ↓ peut perdre le focus sans se fermer (le glissement s'arrêterait).
let dragIcon = null;
let draggingUntil = 0;
function dragDownload(wc, d) {
  if (!d || d.state !== 'completed' || !fs.existsSync(d.path)) return;
  if (!dragIcon) dragIcon = nativeImage.createFromPath(path.join(__dirname, '..', '..', 'renderer', 'zenith.png')).resize({ width: 32, height: 32 });
  draggingUntil = Infinity;
  try {
    wc.startDrag({ file: d.path, icon: dragIcon });
  } finally {
    draggingUntil = Date.now() + 1000;
  }
}
const isDragging = () => Date.now() < draggingUntil;

Object.assign(module.exports, { showDl, showInFolder, setupDownloads, cancelDownload, removeDownload, trashDownload, dragDownload, isDragging });
