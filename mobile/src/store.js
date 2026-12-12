'use strict';

const fav = require('../../commons/favorites');

// Données gardées sur le téléphone (localStorage de l'appli) : réglages, favoris, historique,
// onglets fermés et onglets ouverts pour la prochaine fois. Les onglets privés n'y vont jamais.
const KEY = 'zenith';
const DEFAULTS = {
  settings: { lang: null, engine: 'ddg', theme: 'ambre', mode: 'nuit', vpn: null, vpnApp: null, vpnProfile: null, vpnScope: 'zenith', foldAutoSplit: false, rail: true },
  downloads: [], // { file, url, at, state, dm | uri, mime, bytes, total }
  vpnProfiles: [], // profils WireGuard importés : { name, conf }
  favorites: fav.emptyTree(),
  history: [],
  closed: [],
  session: [],
};

let data;

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    data = { ...DEFAULTS, ...saved, settings: { ...DEFAULTS.settings, ...(saved.settings || {}) } };
  } catch {
    data = JSON.parse(JSON.stringify(DEFAULTS));
  }
  return data;
}

let timer = null;
function save() {
  clearTimeout(timer);
  timer = setTimeout(() => localStorage.setItem(KEY, JSON.stringify(data)), 200);
}

function addHistory(url, title) {
  if (!/^https?:/i.test(url || '')) return;
  const last = data.history[0];
  if (last && last.url === url) {
    last.title = title || last.title;
  } else {
    data.history.unshift({ url, title: title || '', at: Date.now() });
    if (data.history.length > 2000) data.history.length = 2000;
  }
  save();
}

module.exports = { load, save, addHistory, get data() { return data; } };
