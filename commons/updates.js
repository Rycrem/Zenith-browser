'use strict';

// Mises à jour de Zenith, communes au PC et au mobile.

// a est-elle une version plus récente que b ? ('0.3.1', '0.3.0' → true)
function newer(a, b) {
  const x = String(a).split('.').map(Number);
  const y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

const LATEST_RELEASE_API = 'https://api.github.com/repos/Rycrem/Zenith-browser/releases/latest';

// APK de la dernière Release (réponse JSON de LATEST_RELEASE_API) s'il est plus récent que current.
function apkUpdate(release, current) {
  if (!release || release.draft || !/^v?\d+\.\d+\.\d+$/.test(release.tag_name || '')) return null;
  const version = release.tag_name.replace(/^v/, '');
  const apk = (release.assets || []).find((a) => /\.apk$/i.test(a.name));
  if (!apk || !newer(version, current)) return null;
  return { version, url: apk.browser_download_url };
}

module.exports = { newer, LATEST_RELEASE_API, apkUpdate };
