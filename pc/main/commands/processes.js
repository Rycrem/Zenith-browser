'use strict';

const { app, webContents } = require('electron');
const { t } = require('../../../commons/i18n');
const M = require('../../../commons/messengers');
const state = require('../state');
const tabList = require('../tabs/tabs');

// Ce que fait chaque processus de Zenith. Le Gestionnaire des tâches de Windows les nomme tous
// « Zenith » : son PID (colonne PID, onglet Détails) permet de les retrouver dans cette liste.
function labelOf(wc) {
  const url = wc.getURL();
  const tab = state.allTabs().find((tb) => tb.view && tb.view.webContents === wc);
  if (tab) return t('onglet : {title}', { title: tabList.tabTitle(tab) });
  if (state.allWindows().some((w) => w.win && !w.win.isDestroyed() && w.win.webContents === wc)) return t('interface de Zenith (onglets, terminal, barres)');
  const ext = /^chrome-extension:\/\/([a-p]{32})\//.exec(url);
  if (ext) {
    const e = state.exts && state.exts.list.find((x) => x.id === ext[1]);
    return t('extension : {name}', { name: (e && e.name) || ext[1] });
  }
  const appId = Object.keys(M.MESSENGERS).find((id) => M.isOwnUrl(id, url));
  if (appId) return t('appli : {name}', { name: M.MESSENGERS[appId].name });
  if (wc.getType() === 'remote') return t('outils de développement');
  return url.startsWith('file:') ? t('popup de Zenith') : url;
}

const KINDS = {
  Browser: 'processus principal',
  GPU: 'affichage (carte graphique)',
  Zygote: 'lanceur de processus',
  Sandbox_helper: 'lanceur de processus',
  Pepper: 'module',
};
const SERVICES = {
  'network.mojom.NetworkService': 'réseau',
  'storage.mojom.StorageService': 'stockage des sites',
  'audio.mojom.AudioService': 'son',
  'video_capture.mojom.VideoCaptureService': 'caméra',
  'data_decoder.mojom.DataDecoderService': 'décodage d\'images et de données',
  'proxy_resolver.mojom.ProxyResolverFactory': 'proxy',
};

function processCommand(say) {
  const byPid = new Map();
  for (const wc of webContents.getAllWebContents()) {
    if (wc.isDestroyed()) continue;
    const pid = wc.getOSProcessId();
    if (!pid) continue;
    const label = labelOf(wc);
    byPid.set(pid, [...(byPid.get(pid) || []), label]);
  }
  const rows = app.getAppMetrics().map((m) => {
    let what;
    if (byPid.has(m.pid)) what = [...new Set(byPid.get(m.pid))].join(', ');
    else if (m.type === 'Tab') what = t('page ou extension en arrière-plan (cadre d\'un autre site, service worker)');
    else if (m.type === 'Utility') what = SERVICES[m.serviceName] ? t(SERVICES[m.serviceName]) : m.name || m.serviceName || t('service');
    else what = KINDS[m.type] ? t(KINDS[m.type]) : m.type;
    return { pid: m.pid, mb: Math.round((m.memory.workingSetSize || 0) / 1024), what };
  }).sort((a, b) => b.mb - a.mb);
  const total = rows.reduce((s, r) => s + r.mb, 0);
  for (const r of rows) say(`  ${String(r.pid).padStart(6)}  ${String(r.mb).padStart(5)} Mo  ${r.what}`);
  say(t('  {count} processus, {mb} Mo en tout. Comme Chrome, Zenith lance un processus par onglet, extension et appli ouverte, plus ceux du réseau, de l\'affichage et du son : c\'est normal.', { count: rows.length, mb: total }), 'dim');
  say(t('  Le premier nombre est le PID, le même que dans le Gestionnaire des tâches (onglet Détails).'), 'dim');
}

Object.assign(module.exports, { processCommand });
