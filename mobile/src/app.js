'use strict';

const C = require('../../commons/commands');
const fav = require('../../commons/favorites');
const V = require('../../commons/vpn');
const U = require('../../commons/updates');
const { notesFor } = require('../../commons/changelog');
const { THEMES, PRIVATE_ACCENT, accentOf } = require('../../commons/themes');
const { t, setLang } = require('../../commons/i18n');
const netErrors = require('../../commons/net-errors');
const { version } = require('../package.json');
const store = require('./store');
const { Tabs, isNative, fetchJson } = require('./native');
const commands = require('./commands');

// Zenith sur Android (maquettes « pastille flottante », Fold 8 fermé et ouvert).
// Les pages sont des WebView natives sous cette interface ; ici : la pastille, le terminal,
// le menu ⋮, les réglages, les onglets, et la place des pages à l'écran.

const $ = (s) => document.querySelector(s);
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k.nodeType ? k : String(k));
  return el;
}

const ICON = {
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  open: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg>',
  reload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M4 11 12 4l8 7v9H4z"/></svg>',
};

const state = {
  tabs: [],
  active: null,
  nextId: 1,
  split: { on: false, other: null, focus: 0 },
  overlay: null, // 'terminal' | 'menu' | 'settings' | 'cert' | 'tabs' | 'image' | 'auth'
  auth: null, // authentification HTTP affichée : { key, id, host, realm, url }
  authQueue: [], // les suivantes, une à la fois
  settingsPage: null,
  find: null, // { text, active, count }
  outN: 0,
  lastList: [],
  cert: null,
  vpnApps: null,
  vpnOn: false,
  zoom: 100,
  barHidden: false, // barre de recherche rangée par sa flèche (comme sur PC)
};

const app = { state };
const cmd = commands.make(app);

const tabById = (id) => state.tabs.find((x) => x.id === id);
const activeTab = () => tabById(state.active);
// En navigation privée, seuls les onglets privés se voient (et inversement).
const visibleTabs = () => state.tabs.filter((x) => !!x.private === !!(activeTab() && activeTab().private));
// L'onglet où tombe une commande : la moitié active du split, sinon l'onglet courant.
const focusedTab = () => (state.split.on && state.split.focus === 1 ? tabById(state.split.other) : activeTab());
const isOpen = () => window.innerWidth >= 600;
const BAR = 78; // hauteur de la barre de recherche (pastille et ses marges) // Fold ouvert (écran intérieur)
const host = (url) => (url || '').replace(/^https?:\/\/(www\.)?/, '').split(/[/?#]/)[0];
const s = () => store.data.settings;

function accent() {
  const tab = activeTab();
  return tab && tab.private ? PRIVATE_ACCENT : accentOf(s().theme);
}

function applyTheme() {
  const light = s().mode === 'jour' || (s().mode === 'systeme' && window.matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.dataset.mode = light ? 'jour' : 'nuit';
  document.documentElement.style.setProperty('--a', accent());
}

// ---------- Onglets ----------

async function newTab(url, opts = {}) {
  const id = state.nextId++;
  const tab = { id, url: url || null, title: '', icon: null, private: !!opts.private, desktop: false, zoom: 100, loading: !!url, progress: 0, canBack: false, canForward: false, sslError: null, netError: null, created: !!url };
  state.tabs.push(tab);
  if (url) await Tabs.create({ id, url, private: tab.private });
  if (state.split.on) state.split.focus = 0;
  activate(id);
  return tab;
}

// La WebView d'un onglet est créée à son premier affichage, avec son adresse.
function ensureView(tab) {
  if (tab.created) return Promise.resolve();
  tab.created = true;
  return Tabs.create({ id: tab.id, url: tab.url, private: tab.private, desktop: tab.desktop });
}

// Aperçu d'un onglet affiché, pour la vue de tous les onglets (avant qu'il soit caché).
async function snap(tab) {
  if (!tab || !tab.created || !tab.url || !isNative) return;
  const r = await Tabs.thumbnail({ id: tab.id }).catch(() => ({}));
  if (r.data) tab.thumb = r.data;
}

function activate(id) {
  if (!tabById(id)) return;
  snap(focusedTab());
  if (state.split.on && state.split.focus === 1) state.split.other = id;
  else state.active = id;
  state.find = null;
  saveSession();
  render();
}

async function closeTab(id) {
  const i = state.tabs.findIndex((x) => x.id === id);
  if (i < 0) return;
  const [tab] = state.tabs.splice(i, 1);
  if (tab.url && !tab.private) {
    store.data.closed.unshift({ url: tab.url, title: tab.title });
    store.data.closed.length = Math.min(store.data.closed.length, 20);
    store.save();
  }
  if (tab.created) await Tabs.close({ id });
  if (state.split.other === id) setSplit(false);
  const same = state.tabs.filter((x) => !!x.private === !!tab.private);
  if (!state.tabs.length) await newTab(null);
  else if (state.active === id) state.active = (same[Math.min(i, same.length - 1)] || state.tabs[state.tabs.length - 1]).id;
  saveSession();
  render();
}

// Ferme tous les onglets d'un coup ; il reste un onglet d'accueil.
async function closeAll() {
  const all = visibleTabs();
  state.tabs = state.tabs.filter((x) => !all.includes(x));
  for (const tab of all) {
    if (tab.url && !tab.private) store.data.closed.unshift({ url: tab.url, title: tab.title });
    if (tab.created) await Tabs.close({ id: tab.id });
  }
  store.data.closed.length = Math.min(store.data.closed.length, 20);
  setSplit(false);
  // Fin de la navigation privée : on revient aux onglets normaux s'il y en a.
  if (state.tabs.length) activate(state.tabs[state.tabs.length - 1].id);
  else await newTab(null);
}

// Ouvre une adresse dans l'onglet courant (ou la moitié active du split).
async function open(url, opts = {}) {
  if (opts.private) return newTab(url, { private: true });
  let tab = focusedTab();
  if (!tab) tab = await newTab(null);
  tab.output = null;
  tab.url = url;
  tab.sslError = null;
  tab.netError = null;
  tab.loading = true;
  if (tab.created) await Tabs.navigate({ id: tab.id, url });
  else await ensureView(tab);
  closeOverlay();
  render();
}

// Page d'erreur ou non : la page se recharge (↻, « reload », Réessayer).
function reload(tab) {
  tab.netError = null;
  render();
  return Tabs.go({ id: tab.id, action: 'reload' });
}

function goHome() {
  const tab = activeTab();
  if (!tab) return;
  tab.url = null;
  tab.netError = null;
  tab.output = null;
  tab.title = '';
  tab.icon = null;
  render();
}

function setSplit(on) {
  if (!on) {
    state.split = { on: false, other: null, focus: 0 };
  } else if (!state.split.on) {
    const others = state.tabs.filter((x) => x.id !== state.active);
    let other = others[others.length - 1];
    state.split = { on: true, other: other ? other.id : null, focus: 0 };
    if (!other) newTab(null).then((x) => { state.split.other = x.id; state.active = state.tabs[0].id; render(); });
  }
  render();
}

function saveSession() {
  store.data.session = state.tabs.filter((x) => x.url && !x.private).map((x) => x.url);
  store.save();
}

// ---------- Évènements d'Android ----------

Tabs.addListener('page', (e) => {
  const tab = tabById(e.id);
  if (!tab) return;
  Object.assign(tab, { url: e.url || tab.url, title: e.title || tab.title, loading: e.loading, canBack: e.canBack, canForward: e.canForward });
  // Une autre page (back, lien…) remplace la page d'erreur.
  if (tab.netError && e.url && e.url !== tab.netError.url) tab.netError = null;
  if (!e.loading && !tab.private) store.addHistory(tab.url, tab.title);
  if (!e.loading) saveSession();
  render();
});
Tabs.addListener('progress', (e) => {
  const tab = tabById(e.id);
  if (!tab) return;
  tab.progress = e.progress;
  tab.loading = e.progress < 100;
  const bar = document.querySelector(`[data-progress="${e.id}"]`);
  if (bar) bar.style.width = tab.loading ? `${e.progress}%` : '0';
});
// Appui prolongé sur une image d'une page : enregistrer ou copier.
Tabs.addListener('image', (e) => {
  state.image = { id: e.id, src: e.src };
  openOverlay('image');
});
Tabs.addListener('icon', (e) => {
  const tab = tabById(e.id);
  if (tab) {
    tab.icon = e.icon;
    render();
  }
});
Tabs.addListener('sslError', (e) => {
  const tab = tabById(e.id);
  if (!tab) return;
  tab.sslError = { url: e.url, certificate: e.certificate };
  render();
});
// Page tirée vers le bas depuis son haut : un rond ↻ descend et tourne ; au-delà du seuil, lâcher recharge.
const PULL_AT = 90; // pixels CSS
const pullEl = document.body.appendChild(h('div', { id: 'pull', html: ICON.reload }));
Tabs.addListener('pull', (e) => {
  const tab = tabById(e.id);
  const pane = (state.panes || []).find((p) => p.id === e.id);
  const d = Math.min(e.distance || 0, PULL_AT * 1.6);
  if (!tab || !pane || (!d && !e.release)) {
    pullEl.className = '';
    return;
  }
  const ready = d >= PULL_AT;
  pullEl.style.left = `${pane.x + pane.w / 2 - 20}px`;
  pullEl.style.top = `${pane.y + d * 0.6 - 44}px`;
  pullEl.style.transform = `rotate(${d * 3}deg)`;
  pullEl.className = `on${ready ? ' ready' : ''}${e.release ? ' done' : ''}`;
  if (e.release) {
    if (ready) reload(tab);
    setTimeout(() => { pullEl.className = ''; }, 250);
  }
});

// Page qui ne charge pas (site introuvable, hors ligne…) : explication à la place de la page.
Tabs.addListener('netError', (e) => {
  const tab = tabById(e.id);
  const name = netErrors.errorName(e.description, e.code);
  if (!tab || netErrors.isSilent(name)) return;
  tab.netError = { url: e.url, name };
  render();
});
// Site protégé par une authentification HTTP (Elasticsearch…) : Zenith demande le nom d'utilisateur et le mot de passe.
Tabs.addListener('httpAuth', (e) => {
  state.authQueue.push(e);
  if (!state.auth) nextAuth();
});
Tabs.addListener('find', (e) => {
  if (state.find) {
    Object.assign(state.find, { active: e.active, count: e.count });
    const cnt = document.querySelector('.findbar .cnt');
    if (cnt) cnt.textContent = e.count ? `${e.active}/${e.count}` : '0';
  }
});
// Clavier : l'interface remonte de sa hauteur (Android ne la réduit pas en plein écran).
// Selon la version de WebView, le clavier décale aussi la partie visible de la page (visualViewport) :
// on cale le bas de l'interface sur le haut du clavier, dans la partie visible, quel que soit l'ordre des évènements.
let kbNative = 0;
function placeKeyboard() {
  const vv = window.visualViewport;
  const H = window.innerHeight;
  const bottom = vv ? Math.min(H - kbNative + vv.offsetTop, vv.offsetTop + vv.height) : H - kbNative;
  const kb = `${Math.max(0, Math.round(H - bottom))}px`;
  if (document.documentElement.style.getPropertyValue('--kb') === kb) return;
  document.documentElement.style.setProperty('--kb', kb);
  // Pas de render() ici : il referait la barre de commande pendant la saisie (texte effacé,
  // clavier rouvert après un retour). Seules les zones touchables suivent.
  sendHitRects();
}
// Un retour ferme le clavier : on ferme la barre de commande avec lui (après un court délai,
// au cas où le clavier revient tout de suite).
let kbTimer;
Tabs.addListener('keyboard', (e) => {
  const was = kbNative;
  kbNative = (e.height || 0) / window.devicePixelRatio;
  placeKeyboard();
  clearTimeout(kbTimer);
  if (was > 0 && kbNative === 0 && state.overlay === 'terminal') kbTimer = setTimeout(() => { if (kbNative === 0 && state.overlay === 'terminal') closeOverlay(); }, 200);
});
Tabs.addListener('vpn', (e) => {
  state.wgOn = !!e.on;
  render();
});
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', placeKeyboard);
  window.visualViewport.addEventListener('scroll', placeKeyboard);
}
Tabs.addListener('update', (e) => { if (e.error) toast(t('mise à jour impossible : {err}', { err: e.error })); });
// Téléchargements : gardés dans une liste pour la page des téléchargements (les 100 derniers).
Tabs.addListener('download', (e) => {
  const list = store.data.downloads;
  const running = e.dm ? list.find((x) => x.dm === e.dm) : list.find((x) => !x.dm && x.state === 'running' && x.file === e.file);
  if (e.error) {
    if (running) running.state = 'failed';
    toast(t('téléchargement impossible : {err}', { err: e.error }));
  } else if (e.done) {
    if (running) Object.assign(running, { state: 'done' }, e.uri ? { uri: e.uri, mime: e.mime } : {});
    else list.unshift({ file: e.file, at: Date.now(), state: 'done', uri: e.uri, mime: e.mime });
    toast(t('téléchargé : {file}', { file: e.file }));
  } else {
    list.unshift({ file: e.file, url: e.url, at: Date.now(), state: 'running', dm: e.dm });
    toast(t('téléchargement : {file}', { file: e.file }));
  }
  list.length = Math.min(list.length, 100);
  store.save();
  if (state.overlay === 'downloads') render();
});
Tabs.addListener('openUrl', (e) => newTab(e.url));
// Appui sur la notification « Téléchargement terminé »
Tabs.addListener('openDownloads', () => openOverlay('downloads'));
Tabs.addListener('back', () => {
  if (state.overlay === 'settings' && state.settingsPage) {
    state.settingsPage = null;
    render();
  } else if (state.overlay) closeOverlay();
  else if (state.find) closeFind();
  else if (focusedTab() && focusedTab().output) showOutput(focusedTab(), null);
  else {
    const tab = activeTab();
    if (tab && tab.url && tab.canBack) Tabs.go({ id: tab.id, action: 'back' });
    else if (tab && tab.url) goHome();
    else Tabs.exit();
  }
});

// ---------- Terminal et panneaux ----------

async function openOverlay(name) {
  if (name === 'tabs') await snap(focusedTab());
  state.overlay = name;
  state.barHidden = false;
  render();
  if (name === 'downloads') refreshDownloads();
}

// Avancement des téléchargements en cours, chaque seconde tant que la page est ouverte.
async function refreshDownloads() {
  const running = store.data.downloads.filter((x) => x.dm && x.state === 'running');
  if (running.length) {
    const st = await Tabs.downloadStatus({ ids: running.map((x) => x.dm) }).catch(() => ({}));
    for (const x of running) if (st[x.dm]) Object.assign(x, { state: st[x.dm].state, bytes: st[x.dm].bytes, total: st[x.dm].total, mime: st[x.dm].mime });
    store.save();
    if (state.overlay === 'downloads') render();
  }
  if (state.overlay === 'downloads' && store.data.downloads.some((x) => x.state === 'running')) setTimeout(refreshDownloads, 1000);
}

// Fichier téléchargé : un PDF s'ouvre dans un onglet (lecteur de Zenith), le reste avec l'appli qui va avec.
async function openDownload(x) {
  try {
    const r = await Tabs.openFile(Object.assign(x.dm ? { dm: x.dm } : { uri: x.uri }, { mime: x.mime, file: x.file }));
    if (r && r.pdf) {
      closeOverlay();
      await newTab(r.pdf);
    }
  } catch (e) {
    toast(e.message);
  }
}

const size = (n) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} Go` : n > 1e6 ? `${(n / 1e6).toFixed(1)} Mo` : n > 0 ? `${Math.ceil(n / 1e3)} Ko` : '');

function downloadsSheet() {
  const list = store.data.downloads;
  const label = (x) => (x.state === 'done' ? t('terminé') : x.state === 'failed' ? t('échec') : x.total > 0 ? `${Math.round((100 * x.bytes) / x.total)} % · ${size(x.bytes)} / ${size(x.total)}` : t('en cours…'));
  return h('section', { class: 'sheet dls' },
    h('div', { class: 'grab', onclick: closeOverlay }),
    h('div', { class: 'out-head' }, h('span', { class: 'acc' }, '↓'), h('b', {}, t('Téléchargements')),
      h('button', { class: 'chip ml', onclick: () => Tabs.openDownloads() }, t('dossier')),
      list.length ? h('button', { class: 'chip', onclick: () => { store.data.downloads = list.filter((x) => x.state === 'running'); store.save(); render(); } }, t('vider la liste')) : null,
      h('button', { class: 'close', 'aria-label': t('fermer'), onclick: closeOverlay }, '✕')),
    h('div', { class: 'out-body' }, list.length ? list.map((x) => h('div', { class: `dl ${x.state}` },
      h('button', { class: 'dl-main', onclick: () => { if (x.state === 'done') openDownload(x); } },
        h('span', { class: 'dl-ic' }, x.state === 'done' ? '✓' : x.state === 'failed' ? '!' : '↓'),
        h('span', { class: 'rb' }, h('span', { class: 'rtitle' }, x.file), h('span', { class: 'dim small' }, [label(x), x.url && /^https?:/.test(x.url) ? host(x.url) : null].filter(Boolean).join(' · ')),
          x.state === 'running' && x.total > 0 ? h('i', { class: 'dl-bar', style: `width:${Math.round((100 * x.bytes) / x.total)}%` }) : null)),
      h('button', { class: 'x', 'aria-label': t('retirer de la liste'), onclick: () => { store.data.downloads = list.filter((y) => y !== x); store.save(); render(); } }, '✕')))
      : h('p', { class: 'dim pad' }, t('Aucun téléchargement pour l\'instant.'))));
}

function nextAuth() {
  state.auth = state.authQueue.shift() || null;
  if (state.auth) openOverlay('auth');
  else render();
}

// values : { user, pass }, ou null pour annuler (la page 401 du site s'affiche).
function answerAuth(values) {
  const a = state.auth;
  if (!a) return;
  Tabs.httpAuth(values ? { key: a.key, user: values.user, pass: values.pass } : { key: a.key }).catch(() => {});
  state.overlay = null;
  nextAuth();
}

function closeOverlay() {
  if (!state.overlay) return;
  if (state.overlay === 'auth') return answerAuth(null);
  state.overlay = null;
  state.settingsPage = null;
  render();
}

// La réponse d'une commande s'affiche dans un volet au-dessus de la pastille, gardé par onglet ;
// ✕, retour ou un toucher à côté le ferme.
async function run(line) {
  const tab = focusedTab();
  const lines = await cmd.exec(line);
  if (lines.length && tab) showOutput(tab, { cmd: line, lines });
  else if (state.overlay === 'terminal') closeOverlay();
}

function showOutput(tab, output) {
  tab.output = output && { ...output, n: ++state.outN };
  state.overlay = null;
  state.settingsPage = null;
  render();
}

function openTerminal(prefill = '', selectAll = false) {
  state.cmdText = prefill;
  openOverlay('terminal');
  const input = $('#cmd');
  if (input) {
    input.value = prefill;
    input.focus();
    // depuis l'adresse : tout est sélectionné, taper remplace l'ancienne URL
    input.setSelectionRange(selectAll ? 0 : prefill.length, prefill.length);
  }
}

function openFind(text) {
  state.find = { text: text || '', active: 0, count: 0 };
  closeOverlay();
  render();
  const tab = activeTab();
  if (text && tab) Tabs.find({ id: tab.id, text });
  const input = $('#find-input');
  if (input) input.focus();
}

function closeFind() {
  const tab = activeTab();
  if (tab && tab.created) Tabs.find({ id: tab.id, text: '' });
  state.find = null;
  render();
}

async function openCert() {
  const tab = activeTab();
  if (!tab || !tab.url) return;
  state.cert = tab.sslError ? { ...tab.sslError.certificate, secure: false, error: true } : await Tabs.certificate({ id: tab.id });
  openOverlay('cert');
}

function openSettings(page) {
  state.settingsPage = page || null;
  openOverlay('settings');
  if (page === 'vpn') refreshVpn();
  refreshDefault();
}

async function refreshVpn() {
  state.vpnApps = (await Tabs.vpnApps()).apps || [];
  state.vpnOn = (await Tabs.vpnStatus()).on;
  state.wgOn = !!(await Tabs.wgStatus()).on;
  render();
}

// VPN intégré : le profil WireGuard choisi, pour Zenith seul ou pour tout le téléphone.
async function vpnConnect() {
  const p = store.data.vpnProfiles.find((x) => x.name === s().vpnProfile);
  if (!p) throw new Error(t('  importe d\'abord un profil WireGuard (Paramètres › VPN)'));
  await Tabs.wgUp({ conf: V.wireguardFor(p.conf, s().vpnScope === 'all' ? null : 'io.github.rycrem.zenith') });
  state.wgOn = true;
  render();
}

async function vpnDisconnect() {
  await Tabs.wgDown();
  state.wgOn = false;
  render();
}

// Import d'un profil .conf (fichier de ton fournisseur) ou d'un texte collé.
function addVpnProfile(name, conf) {
  if (!V.parseWireguard(conf)) return toast(t('ce n\'est pas un profil WireGuard (.conf) complet'));
  const clean = (name || 'vpn').replace(/\.conf$/i, '').slice(0, 40);
  store.data.vpnProfiles = store.data.vpnProfiles.filter((x) => x.name !== clean).concat({ name: clean, conf });
  s().vpnProfile = clean;
  store.save();
  toast(t('profil {name} importé', { name: clean }));
  render();
}

function importVpnFile() {
  const input = h('input', { type: 'file', accept: '.conf,text/plain,*/*' });
  input.onchange = async () => {
    const f = input.files[0];
    if (f) addVpnProfile(f.name, await f.text());
  };
  input.click();
}

async function refreshDefault() {
  state.isDefault = !!(await Tabs.defaultBrowser({})).held;
  render();
}

let toastTimer;
function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 3000);
}

// ---------- Rendu ----------

function faviconEl(tab, size = 26) {
  if (!tab || !tab.url) return h('span', { class: 'fav-ic home', style: `width:${size}px;height:${size}px`, html: ICON.home });
  if (tab.icon) return h('img', { class: 'fav-ic', src: tab.icon, style: `width:${size}px;height:${size}px`, alt: '' });
  return h('span', { class: 'fav-ic', style: `width:${size}px;height:${size}px` }, (host(tab.url)[0] || '?').toUpperCase());
}

function lockEl(tab) {
  if (!tab || !tab.url) return null;
  const bad = !!tab.sslError || !/^https:/i.test(tab.url);
  return h('button', { class: `lock${bad ? ' bad' : ''}`, 'aria-label': t('certificat du site'), html: bad ? ICON.open : ICON.lock, onclick: openCert });
}

// Barre de recherche : rond du nombre d'onglets, la barre (site, adresse, > orange), rond ⋮.
function pill(tab, opts = {}) {
  const count = visibleTabs().length;
  if (opts.mini) return pillBody(tab, opts);
  return h('div', { class: `bar${tab && tab.private ? ' private' : ''}` },
    h('button', { class: 'circ count hit', 'aria-label': t('onglets'), onclick: () => openOverlay('tabs') }, count),
    pillBody(tab, opts),
    h('button', { class: 'circ dots hit', 'aria-label': t('menu'), onclick: () => openOverlay('menu') }, h('i'), h('i'), h('i')));
}

function pillBody(tab, opts) {
  const el = h('div', {
    class: `pill hit${opts.mini ? ' mini' : ''}${opts.active ? ' active' : ''}${tab && tab.private ? ' private' : ''}`,
  },
  opts.mini ? h('span', { class: 'n' }, opts.n) : null,
  h('span', { class: 'site' }, faviconEl(tab, opts.mini ? 22 : 24)),
  lockEl(tab),
  h('button', { class: 'addr', onclick: () => { if (opts.onFocus) opts.onFocus(); openTerminal(tab && tab.url ? `go ${tab.url}` : '', true); } },
    tab && tab.url ? [h('span', {}, host(tab.url)), h('span', { class: 'dim' }, tab.url.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, ''))] : h('span', { class: 'dim' }, t('commande, recherche, adresse'))),
  opts.wide && tab && tab.url ? [
    h('button', { class: 'nav', 'aria-label': t('recharger'), onclick: () => reload(tab) }, '↻'),
    h('button', { class: 'nav', disabled: !tab.canBack, 'aria-label': t('page précédente'), onclick: () => Tabs.go({ id: tab.id, action: 'back' }) }, '‹'),
    h('button', { class: 'nav', disabled: !tab.canForward, 'aria-label': t('page suivante'), onclick: () => Tabs.go({ id: tab.id, action: 'forward' }) }, '›'),
  ] : null,
  h('button', { class: 'zbtn', 'aria-label': t('terminal'), onclick: () => { if (opts.onFocus) opts.onFocus(); openTerminal(); } }, '>'),
  tab && tab.url && !blocked(tab) ? h('button', { class: 'tuck', 'aria-label': t('Ranger la barre de recherche'), onclick: () => setBarHidden(true), html: ICON.down }) : null,
  opts.mini ? h('button', { class: 'more', 'aria-label': t('menu'), onclick: () => { if (opts.onFocus) opts.onFocus(); openOverlay('menu'); } }, '⋮') : null,
  h('i', { class: 'progress', 'data-progress': tab ? tab.id : '', style: `width:${tab && tab.loading ? tab.progress || 5 : 0}%` }));
  return el;
}

function homeScreen() {
  const recent = fav.recent(store.data.favorites, 5);
  // Même style que l'accueil du PC : des cartes aux bords ronds, les commandes en pastilles.
  return h('div', { class: 'home' },
    h('pre', { class: 'ascii' }, ' _____           _ _   _\n|__  /___ _ __ (_) |_| |__\n  / // _ \\ \'_ \\| | __| \'_ \\\n / /|  __/ | | | | |_| | | |\n/____\\___|_| |_|_|\\__|_| |_|'),
    h('p', { class: 'dim' }, t('Touche > pour taper une commande, une recherche ou une adresse.')),
    h('div', { class: 'hcard' }, h('h3', {}, t('Commandes')),
      C.COMMANDS.filter(([n]) => ['brows', 'go', 'fav', 'add', 'hist', 'vpn', 'help'].includes(n)).map(([n, , d]) => h('button', { class: 'cmdline', onclick: () => openTerminal(`${n} `) }, h('span', { class: 'cname' }, n), h('span', { class: 'dim' }, t(d))))),
    h('div', { class: 'hcard' }, h('h3', {}, t('Favoris récents')),
      recent.length ? recent.map((r, i) => h('button', { class: 'favline', onclick: () => open(r.url) }, h('span', { class: 'num' }, i + 1), r.path)) : h('p', { class: 'dim' }, t('Aucun favori. Sur un site, ⋮ puis Favoris, ou « add dossier/nom ».'))),
    h('div', { class: 'hcard' }, h('h3', {}, t('Nouveautés de la version {version}', { version })),
      h('ul', { class: 'notes' }, notesFor(version, s().lang === 'en' ? 'en' : 'fr', 'android').notes.map((n) => h('li', {}, n)))));
}

function outputSheet(tab) {
  const o = tab.output;
  return h('section', { class: 'outsheet' },
    h('div', { class: 'out-head' }, h('span', { class: 'acc' }, '❯'), h('span', { class: 'cmdtxt' }, o.cmd), h('button', { class: 'close ml', 'aria-label': t('fermer'), onclick: () => showOutput(tab, null) }, '✕')),
    h('div', { class: 'out-body' }, o.lines.map((l) => (l.title
      ? h('button', { class: 'result', onclick: () => open(l.open) },
        h('span', { class: 'dim n' }, `[${l.n}]`),
        h('span', { class: 'rb' }, h('span', { class: 'rtitle' }, l.title), h('span', { class: 'rurl' }, l.sub), l.desc ? h('span', { class: 'rdesc dim' }, l.desc) : null))
      : h(l.open ? 'button' : 'div', { class: `line ${l.c || ''}`, onclick: l.open ? () => open(l.open) : null }, l.t)))));
}

// Certificat refusé ou page qui ne charge pas : un écran à la place de la page.
const blocked = (tab) => !!(tab.sslError || tab.netError);

// Même texte que le PC (commons/net-errors.js) : « Ce site est inaccessible », la raison, des pistes, le code.
function netErrorScreen(tab) {
  const e = netErrors.describe(tab.netError.name);
  const site = host(tab.netError.url);
  return h('div', { class: 'home error' },
    h('div', { class: 'big-lock neterr' }, '!'),
    h('h2', {}, t(e.title)),
    h('p', {}, t(e.reason, { host: site })),
    e.tips.length ? [h('p', { class: 'dim' }, t('Essaie ceci :')), h('ul', { class: 'notes' }, e.tips.map((x) => h('li', {}, t(x))))] : null,
    h('p', { class: 'dim' }, e.code),
    h('div', { class: 'row' }, h('button', { class: 'chip acc-bg', onclick: () => reload(tab) }, t('Réessayer'))));
}

function errorScreen(tab) {
  if (!tab.sslError) return netErrorScreen(tab);
  return h('div', { class: 'home error' },
    h('div', { class: 'big-lock', html: ICON.open }),
    h('h2', {}, t('Votre connexion n\'est pas privée')),
    h('p', {}, t('Le certificat de {host} n\'est pas reconnu : Zenith n\'a pas ouvert la page.', { host: host(tab.sslError.url) })),
    h('div', { class: 'row' }, h('button', { class: 'chip', onclick: openCert }, t('voir le certificat')), h('button', { class: 'chip acc-bg', onclick: goHome }, t('Retour en lieu sûr'))));
}

function setBarHidden(on) {
  state.barHidden = on;
  render();
}

function setRail(on) {
  s().rail = on;
  store.save();
  render();
}

// La colonne suit le doigt : glissée vers la gauche, elle se replie.
function rail() {
  let x0 = null;
  let dx = 0;
  const el = h('aside', {
    class: 'rail hit',
    ontouchstart: (e) => { x0 = e.touches[0].clientX; dx = 0; el.style.transition = 'none'; },
    ontouchmove: (e) => { dx = Math.min(0, e.touches[0].clientX - x0); if (dx < -8) el.style.transform = `translateX(${dx}px)`; },
    ontouchend: () => {
      el.style.transition = '';
      el.style.transform = '';
      if (dx < -60) setRail(false);
    },
  },
    h('div', { class: 'brand' }, 'Zenith'),
    visibleTabs().map((x, i) => h('button', { class: `rt${x.id === state.active || (state.split.on && x.id === state.split.other) ? ' on' : ''}${x.private ? ' private' : ''}`, onclick: () => activate(x.id) },
      h('span', { class: 'dim' }, `[${i + 1}]`), faviconEl(x, 16), h('span', { class: 'ttl' }, x.url ? x.title || host(x.url) : t('accueil')),
      h('span', { class: 'x', onclick: (e) => { e.stopPropagation(); closeTab(x.id); } }, '×'))),
    h('button', { class: 'rt acc', onclick: () => newTab(null) }, t('+ nouvel onglet')),
    h('div', { class: 'grow' }),
    h('button', { class: 'rt', onclick: () => run('fav') }, t('★ favoris')),
    h('button', { class: 'rt', onclick: () => openOverlay('downloads') }, t('↓ téléchargements')),
    h('button', { class: 'fold-rail', 'aria-label': t('replier les onglets'), onclick: () => setRail(false) }, '‹'));
  return el;
}

// Languette de la colonne repliée : on la déplace le long du bord en la faisant glisser
// verticalement ; tirée vers la droite ou touchée, elle rouvre la colonne.
function railTab() {
  const max = window.innerHeight - BAR - 70;
  const top = Math.max(10, Math.min(max, s().railTabY == null ? max : s().railTabY));
  let start = null;
  let moved = false;
  const el = h('button', {
    class: 'rail-tab hit',
    style: `top:${top}px`,
    'aria-label': t('déplier les onglets'),
    ontouchstart: (e) => { start = { x: e.touches[0].clientX, y: e.touches[0].clientY, top }; moved = false; },
    ontouchmove: (e) => {
      const dy = e.touches[0].clientY - start.y;
      const dx = e.touches[0].clientX - start.x;
      if (dx > 40 && Math.abs(dx) > Math.abs(dy)) { start.open = true; return; }
      if (Math.abs(dy) > 8) moved = true;
      if (moved) el.style.top = `${Math.max(10, Math.min(max, start.top + dy))}px`;
    },
    ontouchend: () => {
      if (start.open) return setRail(true);
      if (!moved) return;
      s().railTabY = parseFloat(el.style.top);
      store.save();
      render();
    },
    onclick: () => { if (!moved) setRail(true); },
  }, '›', h('span', {}, visibleTabs().length));
  return el;
}

function menuRow(ic, label, onclick, extra, cls) {
  return h('button', { class: `mi${cls ? ` ${cls}` : ''}`, onclick }, h('span', { class: 'ic' }, ic), h('span', { class: 'lab' }, label), extra || null);
}

function sw(on) {
  return h('span', { class: `sw${on ? ' on' : ''}` });
}

function menuDrawer() {
  const tab = activeTab();
  const page = tab && tab.url;
  const vp = V.findProvider(s().vpn);
  return h('aside', { class: 'drawer menu' },
    h('div', { class: 'dh' }, faviconEl(tab, 18), h('span', { class: 'host' }, page ? host(tab.url) : t('accueil')), h('button', { class: 'more on', onclick: closeOverlay }, '⋮')),
    h('div', { class: 'scroll' },
      menuRow('+', t('Nouvel onglet'), () => { closeOverlay(); newTab(null); }),
      menuRow('◑', t('Navigation privée'), () => { closeOverlay(); newTab(null, { private: true }); }),
      menuRow('◑', t('Ouvrir en navigation privée'), () => { if (page) open(tab.url, { private: true }); closeOverlay(); }, null, page ? '' : 'off'),
      s().vpnProfile
        ? menuRow('⛨', t('VPN'), () => run(state.wgOn ? 'vpn off' : 'vpn on'), sw(state.wgOn))
        : menuRow('⛨', t('VPN'), () => run('vpn on'), h('span', { class: 'x' }, vp ? vp.name : t('choisir dans les paramètres'))),
      h('div', { class: 'msep' }),
      menuRow('◷', t('Historique'), () => run('hist')),
      menuRow('✕', t('Supprimer l\'historique'), () => run('clean'), null, 'red'),
      menuRow('↓', t('Téléchargements'), () => openOverlay('downloads')),
      menuRow('★', t('Favoris'), () => run('fav')),
      menuRow('⧉', t('Onglets récents'), () => {
        state.lastList = store.data.closed.map((c) => c.url);
        const lines = store.data.closed.map((c, i) => ({ n: i + 1, title: c.title || host(c.url), sub: c.url, open: c.url }));
        showOutput(focusedTab(), { cmd: t('Onglets récents'), lines: lines.length ? lines : [{ t: t('  aucun onglet fermé'), c: 'dim' }] });
      }),
      h('div', { class: 'msep' }),
      menuRow('⊕', t('Zoom'), null, h('span', { class: 'zm' },
        h('span', { onclick: () => zoom(-10) }, '−'), h('span', { class: 'val' }, `${tab ? tab.zoom : 100} %`), h('span', { onclick: () => zoom(10) }, '+')), page ? '' : 'off'),
      menuRow('↗', t('Partager'), () => { if (page) Tabs.share({ url: tab.url, title: tab.title }); }, null, page ? '' : 'off'),
      menuRow('⌕', t('Rechercher sur la page'), () => { if (page) openFind(''); }, null, page ? '' : 'off'),
      menuRow('A文', t('Traduire'), () => { if (page) open(`https://translate.google.com/translate?sl=auto&tl=${s().lang === 'en' ? 'en' : 'fr'}&u=${encodeURIComponent(tab.url)}`); }, null, page ? '' : 'off'),
      menuRow('⤓', t('Créer un raccourci'), () => { if (page) Tabs.shortcut({ url: tab.url, title: tab.title || host(tab.url), icon: tab.icon }).then(() => toast(t('raccourci ajouté à l\'écran d\'accueil')), () => toast(t('raccourcis non pris en charge par ce téléphone'))); }, h('span', { class: 'x' }, t('écran d\'accueil')), page ? '' : 'off'),
      menuRow('▭', t('Version ordinateur'), () => { if (!page) return; tab.desktop = !tab.desktop; Tabs.setDesktop({ id: tab.id, on: tab.desktop }); render(); }, sw(tab && tab.desktop), page ? '' : 'off'),
      h('div', { class: 'msep' }),
      menuRow('⚙', t('Paramètres'), () => openSettings(), h('span', { class: 'x' }, '›'))));
}

function zoom(d) {
  const tab = activeTab();
  if (!tab || !tab.url) return;
  tab.zoom = Math.max(50, Math.min(300, tab.zoom + d));
  Tabs.setZoom({ id: tab.id, percent: tab.zoom });
  render();
}

// Réglages : chaque choix lance sa commande, comme la page « settings » du PC.
function settingsPages() {
  const opt = (label, line, on) => h('button', { class: `opt${on ? ' on' : ''}`, onclick: async () => { await cmd.exec(line); if (line.startsWith('vpn')) refreshVpn(); render(); } }, label);
  const row = (label, hint, ...opts) => h('div', { class: 'srow' }, h('div', {}, h('div', {}, label), hint ? h('div', { class: 'dim small' }, hint) : null), h('div', { class: 'opts' }, opts));
  const vp = V.findProvider(s().vpn);
  return {
    general: [t('Général'), '◐', () => [
      row(t('Couleur d\'accent'), null, Object.entries(THEMES).map(([k, c]) => h('button', { class: `dot${s().theme === k ? ' on' : ''}`, style: `background:${c}`, 'aria-label': k, onclick: () => { cmd.exec(`theme ${k}`); render(); } }))),
      row(t('Mode'), null, opt(t('nuit'), 'mode nuit', s().mode === 'nuit'), opt(t('jour'), 'mode jour', s().mode === 'jour'), opt(t('auto'), 'mode systeme', s().mode === 'systeme')),
      row(t('Langue'), null, opt('fr', 'lang fr', s().lang !== 'en'), opt('en', 'lang en', s().lang === 'en')),
      row(t('Moteur de recherche'), null, Object.entries(C.ENGINES).map(([k, e]) => opt(e.label, `engine ${k}`, s().engine === k))),
      row(t('Navigateur par défaut'), state.isDefault ? t('Zenith ouvre les liens des autres applis') : t('les liens des autres applis s\'ouvrent ailleurs'),
        state.isDefault ? h('span', { class: 'opt on' }, t('● activé')) : h('button', { class: 'opt', onclick: () => Tabs.defaultBrowser({ ask: true }).then(() => setTimeout(refreshDefault, 1500)) }, t('faire de Zenith le navigateur par défaut')),
        h('button', { class: 'opt', onclick: () => Tabs.defaultBrowser({ ask: true, settings: true }) }, t('réglages Android'))),
    ]],
    vpn: [t('VPN'), '⛨', () => [
      h('div', { class: 'sub' }, t('VPN intégré (WireGuard)')),
      h('div', { class: 'dim small pad' }, t('Importe le profil WireGuard (.conf) de ton fournisseur (Proton VPN, Mullvad, Surfshark, ton serveur…) : Zenith se connecte lui-même, sans autre appli.')),
      row(t('Connexion'), state.wgOn ? t('connecté : {name}', { name: s().vpnProfile }) : t('déconnecté'),
        store.data.vpnProfiles.length ? h('button', { class: `opt${state.wgOn ? ' on' : ''}`, onclick: () => (state.wgOn ? vpnDisconnect() : vpnConnect()).catch((e) => toast(e.message)) }, state.wgOn ? t('déconnecter') : t('connecter')) : null),
      row(t('Passe par le VPN'), null, opt(t('Zenith seulement'), '', s().vpnScope !== 'all'), opt(t('tout le téléphone'), '', s().vpnScope === 'all')),
      store.data.vpnProfiles.map((x) => row(x.name, (V.parseWireguard(x.conf) || {}).endpoint,
        opt(s().vpnProfile === x.name ? t('● choisi') : t('choisir'), `vpn use ${x.name}`, s().vpnProfile === x.name),
        h('button', { class: 'opt', onclick: () => { store.data.vpnProfiles = store.data.vpnProfiles.filter((y) => y !== x); if (s().vpnProfile === x.name) s().vpnProfile = null; store.save(); render(); } }, t('supprimer')))),
      h('div', { class: 'row pad' },
        h('button', { class: 'chip acc-bg', onclick: importVpnFile }, t('importer un profil (.conf)')),
        h('button', { class: 'chip', onclick: async () => { const text = await navigator.clipboard.readText().catch(() => ''); addVpnProfile('vpn', text); } }, t('coller un profil'))),
      h('div', { class: 'sub' }, t('Ou une appli de VPN')),
      row(t('État'), state.vpnOn ? t('VPN actif') : t('aucun VPN détecté'), h('button', { class: 'opt', onclick: () => run('vpn on') }, t('ouvrir l\'appli')), h('button', { class: 'opt', onclick: () => Tabs.openVpnSettings() }, t('réglages Android'))),
      h('div', { class: 'sub' }, t('Installées sur ce téléphone')),
      (state.vpnApps || []).length ? state.vpnApps.map((a) => row(a.name, a.id, opt(s().vpnApp === a.id ? t('● choisi') : t('choisir'), `vpn use ${a.id}`, s().vpnApp === a.id))) : h('div', { class: 'dim small pad' }, state.vpnApps ? t('aucune appli de VPN trouvée') : '…'),
      h('div', { class: 'sub' }, t('Autres VPN (Play Store)')),
      V.PROVIDERS.filter((p) => !(state.vpnApps || []).some((a) => V.providerOfApp(a) === p)).map((p) => row(p.name, null, opt(vp === p && !s().vpnApp ? t('● choisi') : t('choisir'), `vpn use ${p.id}`, vp === p && !s().vpnApp))),
    ]],
    fold: [t('Écran pliable'), '▭', () => [
      row(t('En dépliant'), null, opt(t('même onglet'), '', !s().foldAutoSplit), opt(t('proposer le split'), '', s().foldAutoSplit)),
      row(t('Colonne d\'onglets'), t('écran ouvert'), opt(t('activée'), '', s().rail), opt(t('désactivée'), '', !s().rail)),
    ]],
    privacy: [t('Confidentialité'), '⛨', () => [
      row(t('Historique'), t('{n} pages', { n: store.data.history.length }), opt(t('vider'), 'clean')),
      row(t('Cookies et cache'), t('déconnecte des sites'), opt(t('tout effacer'), 'clean all')),
    ]],
    about: [t('À propos'), 'i', () => [
      row('Zenith', t('version {v}', { v: version })),
      row(t('Mises à jour'), state.updateMsg, h('button', { class: 'opt', onclick: () => checkUpdate(true) }, t('vérifier'))),
      h('ul', { class: 'notes pad' }, notesFor(version, s().lang === 'en' ? 'en' : 'fr', 'android').notes.map((n) => h('li', {}, n))),
    ]],
  };
}

function settingsDrawer() {
  const pages = settingsPages();
  const wide = isOpen();
  const page = state.settingsPage || (wide ? 'general' : null);
  // Le pli : deux réglages sans commande, changés directement.
  const foldFix = (el) => {
    el.querySelectorAll('.opt').forEach((b) => {
      if (/proposer le split|propose split/.test(b.textContent)) b.onclick = () => { s().foldAutoSplit = true; store.save(); render(); };
      else if (/^(Zenith seulement|Zenith only)$/.test(b.textContent)) b.onclick = () => { s().vpnScope = 'zenith'; store.save(); if (state.wgOn) vpnConnect().catch((e) => toast(e.message)); render(); };
      else if (/^(tout le téléphone|whole phone)$/.test(b.textContent)) b.onclick = () => { s().vpnScope = 'all'; store.save(); if (state.wgOn) vpnConnect().catch((e) => toast(e.message)); render(); };
      else if (/même onglet|same tab/.test(b.textContent)) b.onclick = () => { s().foldAutoSplit = false; store.save(); render(); };
    });
    const rows = el.querySelectorAll('.srow');
    if (page === 'fold' && rows[1]) rows[1].querySelectorAll('.opt').forEach((b, i) => { b.onclick = () => { s().rail = i === 0; store.save(); render(); }; });
    return el;
  };
  const list = h('div', { class: 'slist' }, Object.entries(pages).map(([id, [label, ic]]) => h('button', { class: `si${page === id ? ' on' : ''}`, onclick: () => { state.settingsPage = id; if (id === 'vpn') refreshVpn(); render(); } }, h('span', { class: 'ic' }, ic), h('span', { class: 'lab' }, label), wide ? null : h('span', { class: 'chev' }, '›'))));
  const detail = page ? foldFix(h('div', { class: 'sdetail' }, h('div', { class: 'stitle' }, pages[page][0]), pages[page][2]())) : null;
  // Changement de page des réglages : la nouvelle glisse en place.
  if (state.shownSettings !== undefined && state.shownSettings !== page) (detail || list).classList.add('swap');
  state.shownSettings = page;
  return h('aside', { class: `drawer settings${wide ? ' wide' : ''}` },
    h('div', { class: 'dh' }, h('button', { class: 'back', onclick: () => { if (!wide && state.settingsPage) state.settingsPage = null; else state.overlay = 'menu'; render(); } }, '‹'), h('span', { class: 'acc' }, '⚙'), h('b', {}, t('paramètres')), h('span', { class: 'dim small ml' }, version)),
    wide ? h('div', { class: 'cols' }, list, detail) : h('div', { class: 'scroll' }, detail || list));
}

function certSheet() {
  const c = state.cert || {};
  const tab = activeTab();
  const kv = (k, v) => (v ? h('div', { class: 'kv' }, h('span', { class: 'dim' }, k), h('span', {}, v)) : null);
  return h('section', { class: 'sheet' },
    h('div', { class: 'grab' }),
    h('div', { class: 'cert-head' }, h('span', { class: `lock big${c.secure ? '' : ' bad'}`, html: c.secure ? ICON.lock : ICON.open }),
      h('div', {}, h('b', { class: c.secure ? 'ok' : 'err' }, c.secure ? t('Connexion sécurisée') : c.error ? t('Certificat non reconnu') : t('Connexion non sécurisée')), h('div', { class: 'dim small' }, host(tab && tab.url)))),
    kv(t('Émis pour'), [c.issuedTo, c.issuedToOrg].filter(Boolean).join(' · ')),
    kv(t('Émis par'), [c.issuedBy, c.issuedByOrg].filter(Boolean).join(' · ')),
    kv(t('Valide du'), c.from),
    kv(t('Valide jusqu\'au'), c.until),
    kv(t('Empreinte SHA-256'), c.sha256),
    !c.issuedTo && !c.secure ? h('p', { class: 'dim small' }, t('Cette page n\'utilise pas HTTPS : pas de certificat.')) : null,
    c.sha256 ? h('div', { class: 'row' }, h('button', { class: 'chip', onclick: () => { navigator.clipboard.writeText(c.sha256); toast(t('empreinte copiée')); } }, t('copier l\'empreinte'))) : null);
}

function authSheet() {
  const a = state.auth || {};
  // Saisie et champ actif gardés dans state.auth : un render() (page qui charge…) refait la carte sans les perdre.
  const send = (e) => { e.preventDefault(); answerAuth({ user: $('#auth-user').value, pass: $('#auth-pass').value }); };
  return h('section', { class: 'sheet auth' },
    h('div', { class: 'grab' }),
    h('div', { class: 'cert-head' }, h('span', { class: 'lock big', html: ICON.lock }),
      h('div', {}, h('b', {}, t('Connexion requise')), h('div', { class: 'dim small' }, t('{host} demande un nom d\'utilisateur et un mot de passe.', { host: a.host })))),
    a.realm ? h('p', { class: 'dim small' }, t('Message du site : {realm}', { realm: a.realm })) : null,
    /^http:/i.test(a.url || '') ? h('p', { class: 'small err' }, t('Connexion non sécurisée (HTTP) : le mot de passe passe en clair sur le réseau.')) : null,
    h('form', { class: 'auth-form', onsubmit: send },
      h('label', {}, h('span', { class: 'dim small' }, t('Nom d\'utilisateur')), h('input', { id: 'auth-user', value: a.user || '', oninput: (e) => { a.user = e.target.value; }, onfocus: () => { a.focus = 'user'; }, autocomplete: 'username', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'next' })),
      h('label', {}, h('span', { class: 'dim small' }, t('Mot de passe')), h('input', { id: 'auth-pass', type: 'password', value: a.pass || '', oninput: (e) => { a.pass = e.target.value; }, onfocus: () => { a.focus = 'pass'; }, autocomplete: 'current-password', enterkeyhint: 'go' })),
      h('div', { class: 'row' },
        h('button', { type: 'submit', class: 'chip upd-go' }, t('Se connecter')),
        h('button', { type: 'button', class: 'chip', onclick: () => answerAuth(null) }, t('Annuler')))));
}

function imageSheet() {
  const im = state.image || {};
  const name = /^data:/.test(im.src) ? t('image intégrée à la page') : (im.src || '').replace(/^https?:\/\//, '').split(/[?#]/)[0];
  const act = async (action) => {
    closeOverlay();
    try {
      await Tabs.image({ id: im.id, src: im.src, action });
      if (action === 'copy') toast(t('image copiée'));
    } catch (e) {
      toast(t('image : {err}', { err: e.message }));
    }
  };
  return h('section', { class: 'sheet image' },
    h('div', { class: 'grab', onclick: closeOverlay }),
    h('div', { class: 'dim small pad' }, name),
    h('button', { class: 'mi', onclick: () => act('save') }, h('span', { class: 'ic' }, '↓'), h('span', { class: 'lab' }, t('Enregistrer l\'image'))),
    h('button', { class: 'mi', onclick: () => act('copy') }, h('span', { class: 'ic' }, '⧉'), h('span', { class: 'lab' }, t('Copier l\'image'))));
}

function updateSheet() {
  const u = state.update;
  return h('section', { class: 'sheet' },
    h('div', { class: 'grab' }),
    h('div', { class: 'cert-head' }, h('span', { class: 'upd-ic' }, '↑'),
      h('div', {}, h('b', { class: 'ok' }, t('Mise à jour disponible')), h('div', { class: 'dim small' }, t('Zenith {version} (tu as la {current})', { version: u.version, current: version })))),
    h('p', { class: 'dim small' }, t('L\'APK se télécharge puis Android propose de l\'installer. Tes onglets et réglages sont gardés.')),
    h('div', { class: 'row' },
      h('button', { class: 'chip upd-go', onclick: () => { closeOverlay(); installUpdate(u); } }, t('Installer')),
      h('button', { class: 'chip', onclick: closeOverlay }, t('Plus tard'))));
}

// Au démarrage (ou « vérifier » dans À propos) : une Release plus récente avec un APK ?
// On propose de l'installer.
async function findUpdate() {
  try {
    state.update = U.apkUpdate(await fetchJson(U.RELEASES_API), version);
    state.updateMsg = state.update ? t('Zenith {version} disponible', { version: state.update.version }) : t('Zenith est à jour');
  } catch {
    state.updateMsg = t('vérification impossible (hors ligne ?)');
    throw new Error(state.updateMsg);
  }
  return state.update;
}

async function checkUpdate(manual) {
  if (manual) {
    state.updateMsg = t('vérification…');
    render();
  }
  try {
    await findUpdate();
  } catch {
    if (!manual) return; // on réessaiera au prochain démarrage
  }
  if (state.update && (manual || !state.overlay)) openOverlay('update');
  else if (manual) render();
}

function installUpdate(u) {
  Tabs.installApk(u);
  toast(t('téléchargement de Zenith {version}…', { version: u.version }));
}

// Carte d'onglet : glissée à gauche ou à droite, elle part et l'onglet se ferme.
function swipeToClose(el, id) {
  let x0 = null;
  let dx = 0;
  el.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; dx = 0; el.style.transition = 'none'; }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    dx = e.touches[0].clientX - x0;
    if (Math.abs(dx) > 10) Object.assign(el.style, { transform: `translateX(${dx}px)`, opacity: String(1 - Math.min(0.7, Math.abs(dx) / 300)) });
  }, { passive: true });
  el.addEventListener('touchend', () => {
    el.style.transition = 'transform 0.2s, opacity 0.2s';
    if (Math.abs(dx) > 90) {
      Object.assign(el.style, { transform: `translateX(${dx > 0 ? 120 : -120}%)`, opacity: '0' });
      setTimeout(() => closeTab(id), 180);
    } else Object.assign(el.style, { transform: '', opacity: '' });
  });
  el.addEventListener('click', (e) => { if (Math.abs(dx) > 10) e.stopPropagation(); }, true);
  return el;
}

function tabsView() {
  const list = visibleTabs();
  const priv = activeTab() && activeTab().private;
  return h('section', { class: 'tabsview' },
    h('div', { class: 'tv-head' }, h('b', { class: priv ? 'private-t' : 'acc' }, priv ? t('Navigation privée') : 'Zenith'), h('span', { class: 'dim' }, t(' · {n} onglets', { n: list.length })), h('button', { class: 'chip ml', onclick: closeOverlay }, t('fermer'))),
    h('div', { class: 'cards' }, list.map((x, i) => swipeToClose(h('div', { class: `card${x.id === state.active ? ' on' : ''}${x.private ? ' private' : ''}`, onclick: () => { activate(x.id); closeOverlay(); } },
      h('div', { class: 'hd' }, h('span', { class: 'dim' }, `[${i + 1}]`), faviconEl(x, 14), h('span', { class: 'ttl' }, x.url ? x.title || host(x.url) : t('accueil')), h('button', { class: 'x', 'aria-label': t('fermer l\'onglet'), onclick: (e) => { e.stopPropagation(); closeTab(x.id); } }, '✕')),
      x.thumb && x.url
        ? h('div', { class: 'bd shot' }, h('img', { src: x.thumb, alt: '' }))
        : h('div', { class: 'bd' }, faviconEl(x, 34), x.private ? h('span', { class: 'dim small' }, t('privé')) : null, h('span', { class: 'dim small' }, x.url ? host(x.url) : t('accueil')))), x.id))),
    h('div', { class: 'tv-foot' },
      h('button', { class: 'chip red', onclick: () => { closeOverlay(); closeAll(); } }, t('tout fermer')),
      h('button', { class: 'chip', onclick: () => { closeOverlay(); setSplit(!state.split.on); } }, state.split.on ? 'split off' : 'split'),
      h('button', { class: 'zbtn', onclick: () => { closeOverlay(); newTab(null); } }, '+'),
      h('button', { class: 'chip', onclick: () => { closeOverlay(); newTab(null, { private: true }); } }, t('privé'))));
}

// Une suggestion se lance d'un toucher, avec le texte déjà tapé s'il y en a ;
// go et brows sans texte attendent l'adresse ou la recherche.
function chipRun(c) {
  const i = $('#cmd');
  const text = i.value.trim();
  if (!text && (c === 'go' || c === 'brows')) {
    i.value = `${c} `;
    state.cmdText = i.value;
    i.focus();
    return;
  }
  i.value = '';
  state.cmdText = '';
  run(text ? `${c} ${text}` : c);
}

function terminalSheet() {
  const chips = ['brows', 'go', 'fav', 'add', 'hist', 'tab', 'split', 'vpn', 'help'];
  const tab = activeTab();
  return h('section', { class: 'sheet terminal' },
    h('div', { class: 'grab', onclick: closeOverlay }),
    h('form', { class: 'prompt', onsubmit: (e) => { e.preventDefault(); const v = $('#cmd').value; $('#cmd').value = ''; state.cmdText = ''; run(v); } },
      h('span', { class: 'pill-tag' }, faviconEl(tab, 16), tab && tab.url ? host(tab.url).split('.').slice(-2, -1)[0] || host(tab.url) : t('accueil')),
      h('span', { class: 'acc' }, '›'),
      h('input', { id: 'cmd', value: state.cmdText || '', placeholder: t('commande, recherche, adresse'), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go', oninput: (e) => { state.cmdText = e.target.value; } }),
      // ✕ vide la barre (visible dès qu'il y a du texte) ; le clavier reste ouvert.
      h('button', { type: 'button', class: 'clear', 'aria-label': t('vider'), onmousedown: (e) => e.preventDefault(), onclick: () => { const i = $('#cmd'); i.value = ''; state.cmdText = ''; i.focus(); } }, '✕')),
    h('div', { class: 'chips' }, chips.map((c) => h('button', { type: 'button', class: 'chip', onmousedown: (e) => e.preventDefault(), onclick: () => chipRun(c) }, h('b', {}, c)))));
}

// Rien n'apparaît ni ne disparaît d'un coup : chaque bloc a une clé (data-key) et une animation
// (data-anim). Un bloc nouveau entre (.enter) ; un bloc qui n'est plus là reste le temps de sortir (.leave).
function patch(root, build) {
  const before = new Map([...root.children].filter((el) => el.dataset.key && !el.classList.contains('leave')).map((el) => [el.dataset.key, el]));
  const leaving = [...root.children].filter((el) => el.classList.contains('leave'));
  root.replaceChildren();
  build(root);
  const now = new Set([...root.children].map((el) => el.dataset.key));
  for (const el of root.children) if (el.dataset.key && !before.has(el.dataset.key)) el.classList.add('enter');
  for (const [key, el] of before) {
    if (now.has(key)) continue;
    el.classList.remove('enter');
    el.classList.add('leave');
    leaving.push(el);
    setTimeout(() => el.remove(), 260);
  }
  for (const el of leaving) if (!now.has(el.dataset.key)) root.append(el);
}

function renderFind() {
  patch($('#findbar'), (el) => {
    if (!state.find) return;
    const tab = activeTab();
    el.append(h('div', { class: 'findbar hit', 'data-key': 'find', 'data-anim': 'down' },
      h('input', { id: 'find-input', value: state.find.text, placeholder: t('chercher dans la page'), oninput: (e) => { state.find.text = e.target.value; Tabs.find({ id: tab.id, text: e.target.value }); } }),
      h('span', { class: 'dim small cnt' }, state.find.count ? `${state.find.active}/${state.find.count}` : '0'),
      h('button', { onclick: () => Tabs.find({ id: tab.id, dir: 'prev' }) }, '↑'),
      h('button', { onclick: () => Tabs.find({ id: tab.id, dir: 'next' }) }, '↓'),
      h('button', { onclick: closeFind }, '✕')));
  });
}

function render() {
  applyTheme();
  const priv = !!(activeTab() && activeTab().private);
  if (priv !== state.privOn) {
    state.privOn = priv;
    Tabs.setPrivate({ on: priv });
  }
  const root = $('#ui');
  const tab = activeTab();
  const wide = isOpen();
  const showRail = wide && s().rail;
  const left = showRail ? 176 : 0;
  root.className = state.overlay ? 'with-overlay' : '';
  const k = (el, key, anim) => { el.dataset.key = key; el.dataset.anim = anim; return el; };
  const panes = [];
  if (state.overlay !== 'settings') state.shownSettings = undefined;
  patch(root, () => {
    const area = { x: left, y: 0, w: window.innerWidth - left, h: window.innerHeight };
    // Les pages prennent tout l'écran : la barre de recherche flotte par-dessus.
    const shown = state.split.on && wide ? [tab, tabById(state.split.other)] : [tab];
    // Barre rangée (flèche ⌄) : seulement sur une page, et jamais avec un panneau, la recherche ou une réponse ouverts.
    if (state.overlay || state.find || (focusedTab() && focusedTab().output) || !shown.some((x) => x && x.url && !blocked(x))) state.barHidden = false;
    const hide = state.barHidden ? ' hide' : '';
    shown.forEach((x, i) => {
      const w = area.w / shown.length;
      const box = { x: area.x + i * w, y: 0, w, h: area.h };
      const style = `left:${box.x}px;top:0;width:${box.w}px;height:${box.h}px`;
      if (x && x.url && !blocked(x)) {
        ensureView(x);
        panes.push({ id: x.id, ...box });
      } else {
        root.append(k(h('div', { class: 'screen', style }, x && blocked(x) ? errorScreen(x) : homeScreen()), `screen-${x ? x.id : 0}-${x && blocked(x) ? 'err' : 'home'}`, 'fade'));
      }
      if (shown.length > 1) {
        const focus = () => { state.split.focus = i; };
        root.append(k(h('div', { class: `pill-slot mini${hide}`, style: `left:${box.x}px;width:${box.w}px` }, pill(x, { mini: true, n: i + 1, active: state.split.focus === i, onFocus: focus })), `pill-${i}`, 'rise'));
      }
    });
    // Réponse d'une commande : un volet qui monte au-dessus de la pastille ; ✕ ou un toucher à côté le ferme.
    const ft = focusedTab();
    if (ft && ft.output && !state.overlay) {
      root.append(k(h('div', { class: 'dim-layer', onclick: () => showOutput(ft, null) }), 'outdim', 'fade'));
      root.append(k(outputSheet(ft), `out-${ft.output.n}`, 'up'));
    }
    if (shown.length === 1) root.append(k(h('div', { class: `pill-slot${wide ? ' wide' : ''}${hide}`, style: `left:${area.x}px;width:${area.w}px` }, pill(tab, { wide })), 'pill', 'rise'));
    // Barre rangée : une languette au bord bas, avec une flèche orange, la ressort.
    if (state.barHidden) root.append(k(h('button', { class: 'bar-tab hit', style: `left:${area.x + area.w / 2 - 38}px`, 'aria-label': t('Afficher la barre de recherche'), onclick: () => setBarHidden(false), html: ICON.up }), 'bartab', 'up'));
    if (showRail) root.append(k(rail(), 'rail', 'left'));
    // Colonne repliée : une languette sur le bord gauche la rouvre.
    else if (wide) root.append(k(railTab(), 'railtab', 'left'));

    if (state.overlay) root.append(k(h('div', { class: 'dim-layer', onclick: closeOverlay }), 'dim', 'fade'));
    const ov = { terminal: [terminalSheet, 'up'], menu: [menuDrawer, 'pop'], settings: [settingsDrawer, 'pop'], cert: [certSheet, 'up'], image: [imageSheet, 'up'], tabs: [tabsView, 'zoom'], update: [updateSheet, 'up'], downloads: [downloadsSheet, 'up'], auth: [authSheet, 'up'] }[state.overlay];
    if (ov) root.append(k(ov[0](), state.overlay, ov[1]));
  });
  renderFind();

  // Pages sous l'interface ; l'écran entier va à l'interface quand un panneau est ouvert.
  Tabs.layout({ panes: state.overlay === 'tabs' ? [] : panes, ratio: window.devicePixelRatio });
  state.panes = panes;
  state.pagesShown = panes.length > 0;
  sendHitRects();
  if (state.overlay === 'terminal') setTimeout(() => { const i = $('#cmd'); if (i && document.activeElement !== i) i.focus(); }, 0);
  if (state.overlay === 'auth') setTimeout(() => { const i = $(`#auth-${state.auth && state.auth.focus === 'pass' ? 'pass' : 'user'}`); if (i && !document.activeElement.closest('.auth')) i.focus(); }, 0);
}

function sendHitRects() {
  requestAnimationFrame(() => {
    const rects = [...document.querySelectorAll('.hit')].filter((el) => !el.closest('.leave') && !el.closest('.pill-slot.hide')).map((el) => el.getBoundingClientRect()).map((r) => ({ x: r.left, y: r.top, w: r.width, h: r.height }));
    Tabs.setHitRects({ rects, ratio: window.devicePixelRatio, all: !!state.overlay || !state.pagesShown || !!(focusedTab() && focusedTab().output) });
  });
}

// Les zones touchables se mesurent à l'écran : une barre qui glisse ou apparaît encore est mal placée.
// On les renvoie quand son mouvement se termine (sinon la barre revenue ne répond plus).
$('#ui').addEventListener('transitionend', sendHitRects);
$('#ui').addEventListener('animationend', sendHitRects);

Object.assign(app, { reload, vpnConnect, vpnDisconnect, activeTab, open, newTab, closeTab, closeAll, activate, goHome, setSplit, openFind, openSettings, applyTheme, render, findUpdate, installUpdate });

// Fold : en dépliant, on garde l'onglet en grand ; le split ne s'ouvre seul que si le réglage le demande
// (foldAutoSplit, nouveau nom pour que l'ancien foldSplit enregistré à oui ne compte plus).
let wasOpen = isOpen();
let lastWidth = window.innerWidth;
window.addEventListener('resize', () => {
  // Seule la hauteur change (clavier) : on ne refait pas l'interface pendant la saisie.
  if (window.innerWidth === lastWidth && (state.overlay === 'terminal' || state.overlay === 'auth')) return placeKeyboard();
  lastWidth = window.innerWidth;
  const now = isOpen();
  if (now && !wasOpen && s().foldAutoSplit && state.tabs.filter((x) => x.url).length > 1 && !state.split.on) setSplit(true);
  if (!now && state.split.on) state.split = { on: false, other: null, focus: 0 };
  wasOpen = now;
  render();
  // En dépliant, la taille et la densité de l'écran arrivent parfois en deux temps.
  setTimeout(render, 350);
});
window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', render);

async function start() {
  store.load();
  setLang(s().lang || (/^fr/i.test(navigator.language) ? 'fr' : 'en'));
  const started = await Tabs.launchUrl();
  const launch = started.url;
  // Les onglets de la dernière fois : leur page se charge quand on les affiche.
  for (const url of store.data.session) {
    state.tabs.push({ id: state.nextId++, url, title: host(url), icon: null, private: false, desktop: false, zoom: 100, loading: false, progress: 0, canBack: false, canForward: false, sslError: null, netError: null, created: false });
  }
  // Au démarrage : un nouvel onglet ; les autres ne se chargent qu'une fois ouverts.
  await newTab(launch || null);
  if (started.open === 'downloads') openOverlay('downloads');
  else if (isNative) checkUpdate();
}

start();
