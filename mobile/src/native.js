'use strict';

const { registerPlugin, CapacitorHttp, Capacitor } = require('@capacitor/core');

// Pont vers la partie Android (android/app/src/main/java/…/TabsPlugin.java).
// Dans un navigateur (aperçu, captures), une imitation avec des <iframe> prend le relais.

const listeners = {};
const emit = (name, data) => (listeners[name] || []).forEach((f) => f(data));

const web = {
  frames: new Map(),
  async create({ id, url }) {
    const f = document.createElement('iframe');
    f.className = 'web-page';
    f.style.display = 'none';
    f.onload = () => f.dataset.url && emit('page', { id, url: f.dataset.url, title: f.dataset.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0], loading: false, canBack: false, canForward: false, progress: 100 });
    document.getElementById('pages').appendChild(f);
    this.frames.set(id, f);
    if (url) this.navigate({ id, url });
  },
  async navigate({ id, url }) {
    const f = this.frames.get(id);
    f.dataset.url = url;
    f.src = url;
    emit('page', { id, url, title: '', loading: true, progress: 10 });
  },
  async close({ id }) {
    const f = this.frames.get(id);
    if (f) f.remove();
    this.frames.delete(id);
  },
  async go() {},
  async httpAuth() {},
  async layout({ panes }) {
    for (const f of this.frames.values()) f.style.display = 'none';
    for (const p of panes) {
      const f = this.frames.get(p.id);
      if (!f) continue;
      Object.assign(f.style, { display: 'block', left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px` });
    }
  },
  async setHitRects() {},
  async thumbnail() { return {}; },
  async downloadStatus() { return {}; },
  async openFile() {},
  async wgUp() { throw new Error('VPN intégré : seulement sur Android'); },
  async wgDown() {},
  async wgStatus() { return { on: false }; },
  async setPrivate() {},
  async defaultBrowser() { return { held: false }; },
  async certificate({ id }) {
    const f = this.frames.get(id);
    const url = (f && f.dataset.url) || '';
    const host = url.replace(/^https?:\/\//, '').split('/')[0];
    return { secure: url.startsWith('https:'), issuedTo: host, issuedBy: '(aperçu sans Android)' };
  },
  async image() { throw new Error('seulement sur Android'); },
  async setZoom() {},
  async setDesktop() {},
  async find() {},
  async share() {},
  async shortcut() {},
  async launchUrl() { return {}; },
  async clearData() {},
  async openDownloads() {},
  async vpnApps() { return { apps: [{ id: 'hotspotshield.android.vpn', name: 'Hotspot Shield' }] }; },
  async vpnStatus() { return { on: false }; },
  async openApp() {},
  async openVpnSettings() {},
  async installApk({ url }) { window.open(url, '_blank'); },
  async exit() {},
  async info() { return { privateProfiles: true }; },
  async addListener(name, fn) {
    (listeners[name] = listeners[name] || []).push(fn);
    return { remove() {} };
  },
};

const isNative = Capacitor.isNativePlatform();
const Tabs = isNative ? registerPlugin('ZenithTabs') : web;
// Sur Android, les pages sont sous l'interface : le fond opaque de l'imitation les cacherait.
if (isNative) document.getElementById('pages').remove();

// Page de résultats DuckDuckGo (pour « brows ») : par Android, sans les limites CORS du navigateur.
async function fetchText(url) {
  if (isNative) {
    const r = await CapacitorHttp.get({ url, responseType: 'text', headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 15) Zenith' } });
    return typeof r.data === 'string' ? r.data : '';
  }
  const r = await fetch(url);
  return r.text();
}

// Réponse JSON (API GitHub) : Android la renvoie déjà lue quand le serveur dit application/json.
async function fetchJson(url) {
  if (isNative) {
    const r = await CapacitorHttp.get({ url, headers: { 'User-Agent': 'Zenith', Accept: 'application/vnd.github+json' } });
    if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
    return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

module.exports = { Tabs, isNative, fetchText, fetchJson };
