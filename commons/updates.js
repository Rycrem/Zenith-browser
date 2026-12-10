'use strict';

// Mises à jour de Zenith, communes au PC et au mobile.

// a est-elle une version plus récente que b ? ('0.3.1', '0.3.0' → true)
function newer(a, b) {
  const x = String(a).split('.').map(Number);
  const y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

// L'APK a ses propres Releases (android-vX.Y.Z), jamais marquées « latest » : on les liste.
const RELEASES_API = 'https://api.github.com/repos/Rycrem/Zenith-browser/releases?per_page=30';

// APK le plus récent des Releases (réponse JSON de RELEASES_API) s'il est plus récent que current.
function apkUpdate(releases, current) {
  let best = null;
  for (const r of [].concat(releases || [])) {
    const m = /^(?:android-)?v?(\d+\.\d+\.\d+)$/.exec(r.tag_name || '');
    const apk = (r.assets || []).find((a) => /\.apk$/i.test(a.name));
    if (r.draft || !m || !apk || !newer(m[1], best ? best.version : current)) continue;
    best = { version: m[1], url: apk.browser_download_url };
  }
  return best;
}

module.exports = { newer, RELEASES_API, apkUpdate };
