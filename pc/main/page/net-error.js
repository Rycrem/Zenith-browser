'use strict';

// Applis du tiroir (WhatsApp, Discord…) et applis installées (PWA) : elles n'ont pas d'écran du
// terminal, la page d'erreur y est une petite page HTML aux couleurs de Zenith, chargée à la place.
// « Réessayer » est un lien vers l'adresse qui n'a pas chargé.
const { t } = require('../../../commons/i18n');
const netErrors = require('../../../commons/net-errors');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function errorPageUrl(url, name) {
  const theme = require('../window/theme');
  const c = theme.isLight() ? { bg: '#F6F7F9', text: '#1C232C', dim: '#5E6876', line: '#D3D8DF' } : { bg: '#0E1116', text: '#D6DEE8', dim: '#8A96A6', line: '#1F2630' };
  const accent = theme.accentColor();
  const e = netErrors.describe(name);
  const host = netErrors.hostOf(url);
  const tips = e.tips.length ? `<p>${esc(t('Essaie ceci :'))}</p><ul>${e.tips.map((x) => `<li>${esc(t(x))}</li>`).join('')}</ul>` : '';
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(host)}</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<style>
body { margin: 0; background: ${c.bg}; color: ${c.text}; font: 14px/1.6 'JetBrains Mono', 'Cascadia Code', Consolas, monospace; }
main { max-width: 640px; margin: 48px auto; padding: 0 24px; }
.sign { width: 44px; height: 44px; border: 3px solid ${c.dim}; color: ${c.dim}; border-radius: 50%; display: grid; place-items: center; font-size: 26px; font-weight: 800; margin-bottom: 20px; }
h1 { margin: 0 0 16px; font-size: 22px; font-weight: 600; }
ul { margin: 0; padding-left: 22px; }
.dim { color: ${c.dim}; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin: 24px 0; }
.url { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
a { flex: none; padding: 6px 14px; border-radius: 4px; background: ${accent}; color: #0E1116; text-decoration: none; }
</style></head><body><main>
<div class="sign">!</div>
<h1>${esc(t(e.title))}</h1>
<p>${esc(t(e.reason, { host }))}</p>
${tips}
<p class="dim">${esc(name)}</p>
<div class="row"><span class="dim url">${esc(url)}</span><a href="${esc(url)}">${esc(t('Réessayer'))}</a></div>
</main></body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function watchLoadErrors(wc) {
  wc.on('did-fail-load', (e, code, desc, url, isMainFrame) => {
    const name = netErrors.errorName(desc);
    // Sans description : la page affichée a seulement cessé de charger, elle reste.
    if (!isMainFrame || !desc || code === -3 || netErrors.isSilent(name) || /^data:/.test(url)) return;
    wc.loadURL(errorPageUrl(url, name)).catch(() => {});
  });
}

Object.assign(module.exports, { errorPageUrl, watchLoadErrors });
