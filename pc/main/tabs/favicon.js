'use strict';

const state = require('../state');
const ui = require('../window/ui');
const tabList = require('./tabs');
const { imageType } = require('../../../commons/image-type');

const MAX_BYTES = 200 * 1024;
const cache = new Map(); // adresse de l'icône → data: URL ('' si illisible), hors navigation privée

// L'icône est lue par le processus principal, avec la session de l'onglet, puis passée à
// l'interface en data: URL : l'interface ne charge rien depuis les sites.
async function readFavicon(tab, url) {
  if (url.startsWith('data:image/')) return url.length <= MAX_BYTES * 1.4 ? url : '';
  if (!/^https?:/.test(url)) return '';
  try {
    const res = await tabList.sesOf(tab).fetch(url);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    const type = imageType(buf, (res.headers.get('content-type') || '').split(';')[0].trim());
    if (!type || !buf.length || buf.length > MAX_BYTES) return '';
    return `data:${type};base64,${buf.toString('base64')}`;
  } catch {
    return null; // réseau : on réessaiera à la prochaine visite
  }
}

async function iconFrom(tab, url) {
  let data = cache.get(url);
  if (data !== undefined) return data;
  data = await readFavicon(tab, url);
  if (data !== null && !tab.private && !state.privateMode) {
    if (cache.size > 300) cache.clear();
    cache.set(url, data);
  }
  return data || '';
}

// Comme Chrome : chaque icône annoncée par la page à son tour, puis /favicon.ico du site.
async function setFavicon(tab, urls) {
  const key = urls.join(' ');
  tab.faviconUrl = key;
  const candidates = [...urls];
  try {
    const ico = new URL('/favicon.ico', tab.url).href;
    if (/^https?:/.test(ico) && !candidates.includes(ico)) candidates.push(ico);
  } catch {
    // adresse sans site : pas de /favicon.ico à essayer
  }
  let data = '';
  for (const url of candidates) {
    data = await iconFrom(tab, url);
    if (data || tab.faviconUrl !== key) break;
  }
  if (tab.faviconUrl !== key) return; // une autre page est arrivée entre-temps
  tab.favicon = data;
  if (!tab.private && !state.privateMode) require('../favorites/icons').remember(tab.url, data);
  ui.sendState();
}

// Nouvelle page : l'ancienne icône reste jusqu'à la fin du chargement (pas de clignotement
// d'une page à l'autre du même site), puis, si la page n'en a pas annoncé, /favicon.ico du site.
function faviconNavigated(tab) {
  tab.faviconUrl = null;
}

function faviconLoaded(tab) {
  if (tab.faviconUrl === null) setFavicon(tab, []);
}

Object.assign(module.exports, { setFavicon, faviconNavigated, faviconLoaded });
