'use strict';

// Manifeste d'un site (PWA) : ce qu'il faut pour l'installer comme une appli, ou null s'il ne
// s'installe pas. Comme Chrome : un nom, une icône (ici PNG, JPEG ou ICO) et un affichage d'appli.
const DISPLAYS = ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'];

function parseManifest(m, manifestUrl, pageUrl) {
  const name = String(m.name || m.short_name || '').trim().slice(0, 60);
  const icons = (Array.isArray(m.icons) ? m.icons : [])
    .filter((i) => i && i.src && !/svg/.test(i.type || '') && !/\.svg$/i.test(i.src) && !/monochrome/.test(i.purpose || ''))
    .map((i) => ({ src: i.src, size: Math.max(0, ...String(i.sizes || '0').split(/\s+/).map((s) => parseInt(s, 10) || 0)) }))
    .sort((a, b) => b.size - a.size);
  if (!name || !icons.length || !DISPLAYS.includes(m.display)) return null;
  try {
    const url = new URL(m.start_url || pageUrl, manifestUrl).href;
    const scope = new URL(m.scope || './', m.scope ? manifestUrl : url).href;
    if (!/^https:/.test(url) || new URL(url).origin !== new URL(pageUrl).origin) return null;
    return { name, url, scope: url.startsWith(scope) ? scope : new URL('./', url).href, icon: new URL(icons[0].src, manifestUrl).href };
  } catch {
    return null;
  }
}

module.exports = { parseManifest };
