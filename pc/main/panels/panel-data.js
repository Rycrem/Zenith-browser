'use strict';

const { t, getLang } = require('../../../commons/i18n');
const fav = require('../../../commons/favorites');
const state = require('../state');
const icons = require('../favorites/icons');
const ui = require('../window/ui');
const tabList = require('../tabs/tabs');
const audio = require('../audio/audio');
const mobile = require('../page/mobile');

function audioData() {
  return {
    title: t('son'),
    all: t('tout le navigateur'),
    volume: audio.globalVolume(),
    muted: !!state.settings.data.muteAll,
    empty: t('Aucun onglet ne joue de son.'),
    hint: t('clic sur le titre : aller à l\'onglet'),
    labels: { play: t('lecture'), pause: t('pause'), mute: t('couper le son'), unmute: t('remettre le son'), down: t('baisser'), up: t('monter') },
    tabs: audio.audioTabs().map((tb) => ({
      id: tb.id,
      n: state.tabs.indexOf(tb) + 1,
      title: tb.title || ui.hostOf(tb.url),
      host: ui.hostOf(tb.url),
      playing: tb.media === 'playing' || (!tb.media && tb.audible),
      audible: !!tb.audible,
      muted: audio.isMuted(tb),
      volume: audio.tabVolume(tb),
    })),
  };
}

function extData() {
  return {
    title: t('extensions'),
    hint: t('★ épingle l\'extension dans la barre du bas · « ext » pour les gérer'),
    empty: t('aucune extension (« ext add »)'),
    labels: { pin: t('Épingler dans la barre du bas'), unpin: t('Retirer de la barre du bas'), open: t('Ouvrir (Alt+{n})'), on: t('Activer'), off: t('Désactiver') },
    list: state.exts.summary(),
  };
}

function formatSize(bytes) {
  let n = bytes;
  let u = 0;
  while (n >= 1024 && u < 3) {
    n /= 1024;
    u++;
  }
  const num = n.toLocaleString(getLang() === 'en' ? 'en-US' : 'fr-FR', { maximumFractionDigits: u ? 1 : 0 });
  return [t('{n} o', { n: num }), t('{n} Ko', { n: num }), t('{n} Mo', { n: num }), t('{n} Go', { n: num })][u];
}

function formatEta(seconds) {
  if (seconds < 60) return t('{n} s restantes', { n: Math.max(1, Math.round(seconds)) });
  if (seconds < 3600) return t('{n} min restantes', { n: Math.round(seconds / 60) });
  return t('{n} h restantes', { n: Math.round(seconds / 360) / 10 });
}

function dlRow(d, i) {
  const pct = d.total ? Math.min(100, Math.round((d.received / d.total) * 100)) : null;
  let label;
  if (d.state === 'completed') label = `${formatSize(d.received)} · ${t('terminé')}`;
  else if (d.state === 'progressing') {
    const parts = [d.total ? `${formatSize(d.received)} / ${formatSize(d.total)}` : formatSize(d.received)];
    if (d.paused) parts.push(t('en pause'));
    else if (d.speed) {
      parts.push(t('{speed}/s', { speed: formatSize(d.speed) }));
      if (d.total) parts.push(formatEta((d.total - d.received) / d.speed));
    }
    label = parts.join(' · ');
  } else label = d.state === 'cancelled' ? t('annulé') : t('interrompu');
  return { i, name: d.name, state: d.state, pct, label };
}

function dlData() {
  return {
    title: t('téléchargements'),
    rows: state.downloads.map(dlRow),
    empty: t('Aucun téléchargement.'),
    dir: t('ouvrir le dossier Téléchargements'),
    hint: 'Ctrl+J',
    folder: t('dossier'),
    folderTitle: t('Afficher dans le dossier'),
    openTitle: t('Ouvrir le fichier (ou le glisser pour le copier ailleurs)'),
    cancelTitle: t('Annuler le téléchargement'),
    removeTitle: t('Retirer de la liste (le fichier reste)'),
    trashTitle: t('Supprimer le fichier de l\'ordinateur (corbeille)'),
  };
}

// opts.folder : un dossier de la barre des favoris ; opts.more : les favoris du premier niveau
// qui ne tiennent pas dans la barre. Les chemins restent ceux de l'arbre complet (prefix).
function favScope(opts) {
  const root = state.favorites.data.tree;
  const node = opts && typeof opts.folder === 'string' ? fav.getNode(root, opts.folder) : null;
  if (node && node.type === 'folder') return { tree: node, prefix: fav.splitPath(opts.folder).join('/'), title: `${node.name}/` };
  if (opts && Array.isArray(opts.more)) {
    const names = new Set(opts.more.map(String));
    return { tree: { type: 'folder', name: '', manual: true, children: fav.ordered(root).filter((c) => names.has(c.name)) }, prefix: '', title: t('favoris') };
  }
  return { tree: root, prefix: '', title: t('favoris'), full: true, search: !!(opts && opts.search) };
}

function favData(opts) {
  const tab = tabList.activeTab();
  const scope = favScope(opts);
  return {
    title: scope.title,
    tree: scope.tree,
    prefix: scope.prefix,
    manage: scope.full || (opts && opts.sub) ? null : t('Gérer les favoris…'),
    sub: !!(opts && opts.sub),
    search: scope.search,
    autoClose: !scope.full,
    icons: Object.fromEntries(fav.allLinks(scope.tree).map((l) => [l.url, icons.iconFor(l.url)])),
    current: tab && !tab.screen ? tab.url : '',
    empty: t('Aucun favori : « add nom » ajoute la page, « fav import » ceux d\'un autre navigateur.'),
    none: t('Aucun favori ne correspond.'),
    filter: t('filtrer…'),
    openTitle: t('ouvrir (Ctrl+clic : nouvel onglet)'),
    newTab: t('Ouvrir le lien dans un nouvel onglet'),
    copy: t('Copier le lien'),
    edit: t('Modifier'),
    remove: t('Supprimer'),
    ok: t('OK'),
    cancel: t('Annuler'),
  };
}

function mobileData() {
  const cur = state.mobile;
  return {
    title: t('mobile'),
    hint: t('Ctrl+Alt+M · les pages se rechargent'),
    desktop: t('ordinateur'),
    desktopTitle: t('Revenir à l\'affichage ordinateur'),
    custom: t('résolution personnalisée'),
    name: t('nom (pour l\'enregistrer)'),
    width: t('largeur'),
    height: t('hauteur'),
    apply: t('essayer'),
    save: t('enregistrer'),
    removeTitle: t('Supprimer cette résolution'),
    on: !!cur,
    devices: mobile.allDevices().map((d, i) => ({ i, name: d.name, size: `${d.width} × ${d.height}`, custom: !!d.custom, active: !!cur && cur.name === d.name && cur.width === d.width && cur.height === d.height })),
  };
}

const PANELS = {
  dl: { file: 'downloads.html', width: 420, data: dlData },
  // Le téléchargement qui vient de démarrer, seul, au-dessus du bouton ↓.
  dlnew: { file: 'downloads.html', width: 420, data: () => ({ ...dlData(), title: t('téléchargement lancé'), rows: state.downloads.slice(0, 1).map(dlRow) }) },
  fav: { file: 'favorites.html', width: 380, data: favData },
  audio: { file: 'audio.html', width: 440, data: audioData },
  ext: { file: 'extensions.html', width: 360, data: extData },
  mobile: { file: 'mobile.html', width: 340, data: mobileData },
  // Flèche ⌃ de la barre du bas : WhatsApp, Messages, Discord.
  apps: { file: 'apps.html', width: 270, data: () => require('../messengers/messengers').trayData() },
  // Cadenas de la barre d'adresse : le certificat du site.
  cert: { file: 'cert.html', width: 460, data: () => require('../security/certificates').certData(tabList.activeTab()) },
};

Object.assign(module.exports, { PANELS, formatSize });
