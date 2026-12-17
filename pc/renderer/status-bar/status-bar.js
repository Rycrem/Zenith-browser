'use strict';

// La couleur passe par le style de l'élément : la CSP de l'interface refuse l'attribut style.
function extBadge(e) {
  const b = h('span', { class: 'ext-badge' }, e.badge);
  if (e.badgeColor) b.style.background = e.badgeColor;
  return b;
}

// ------------------------------------------------ barre des favoris

// Le premier niveau des favoris, à gauche de la barre du bas. Ses boutons ne sont recréés que
// quand les favoris changent (favBarKey), pour que clics et glisser ne soient pas perdus.
// Ceux qui ne tiennent pas sont cachés et passent dans ».
const favBarEl = h('span', { id: 'fav-bar' });
let favBarKey = null;
let favHidden = [];
let favDrag = null; // nom du favori glissé

// Un dossier s'ouvre au clic, ou seul quand la souris reste FAV_HOVER_MS dessus. Sa liste se ferme
// quand la souris la quitte un moment (processus principal, favLeave).
const FAV_HOVER_MS = 400;
let favHoverTimer = null;
function favOpenFolder(name, el, hover) {
  api.panel('fav', el.getBoundingClientRect().left, { folder: name }, hover);
}

// Loupe : chercher dans tous les favoris.
const favSearch = h('button', {
  type: 'button',
  id: 'fav-search',
  class: 'chip fav',
  onclick: (e) => api.panel('fav', e.currentTarget.getBoundingClientRect().left, { search: true }),
}, searchIcon());

const favMore = h('button', {
  type: 'button',
  id: 'fav-more',
  class: 'chip fav',
  title: t('Autres favoris'),
  onclick: (e) => api.panel('fav', e.currentTarget.getBoundingClientRect().left, favHidden.length ? { more: favHidden } : undefined),
}, '»');

function favChip(f) {
  const folder = f.type === 'folder';
  const newTab = (e) => e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1;
  const icon = folder ? null
    : h('img', { class: 'favicon', src: f.icon || 'zenith.png', alt: '', onerror: (e) => { if (!e.target.src.endsWith('zenith.png')) e.target.src = 'zenith.png'; } });
  const b = h('button', {
    type: 'button',
    class: `chip fav${folder ? ' folder' : ''}`,
    draggable: 'true',
    'data-name': f.name,
    title: folder ? t('{name}/ · {n} favoris', { name: f.name, n: f.count }) : `${f.name}\n${f.url}`,
    onclick: (e) => (folder ? favOpenFolder(f.name, e.currentTarget) : api.favOpen(f.url, newTab(e))),
    onmousedown: (e) => { if (e.button === 1) e.preventDefault(); },
    onauxclick: (e) => { if (e.button === 1 && !folder) api.favOpen(f.url, true); },
    onmouseenter: (e) => {
      clearTimeout(favHoverTimer);
      if (!folder || favDrag) return;
      const el = e.currentTarget;
      favHoverTimer = setTimeout(() => favOpenFolder(f.name, el, true), FAV_HOVER_MS);
    },
    onmouseleave: () => {
      clearTimeout(favHoverTimer);
      if (folder) api.favLeave();
    },
  }, icon, h('span', { class: 'fav-name' }, f.name), folder ? h('span', { class: 'fav-up' }, '▴') : null);
  // Glisser un favori à une autre place de la barre, ou dans un dossier (son milieu).
  const where = (e) => {
    const r = b.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    if (folder) return x < 0.25 ? 'before' : x > 0.75 ? 'after' : 'into';
    return x < 0.5 ? 'before' : 'after';
  };
  const clear = () => favBarEl.querySelectorAll('.drop-before, .drop-after, .drop-into').forEach((el) => el.classList.remove('drop-before', 'drop-after', 'drop-into'));
  b.addEventListener('dragstart', (e) => {
    favDrag = f.name;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', f.name);
    b.classList.add('dragging');
  });
  b.addEventListener('dragend', () => {
    favDrag = null;
    b.classList.remove('dragging');
    clear();
  });
  b.addEventListener('dragover', (e) => {
    if (!favDrag || favDrag === f.name) return;
    e.preventDefault();
    clear();
    b.classList.add(`drop-${where(e)}`);
  });
  b.addEventListener('dragleave', () => b.classList.remove('drop-before', 'drop-after', 'drop-into'));
  b.addEventListener('drop', (e) => {
    if (!favDrag) return;
    e.preventDefault();
    clear();
    api.favMove(favDrag, f.name, where(e));
  });
  return b;
}

// Barre de commande rangée : sa languette (132 px, term-bar.js) est dans la barre du bas, au milieu
// de l'écran actif. Bord gauche de la languette, ou null quand elle n'est pas là.
const LANGUETTE_W = 132;
function languetteLeft() {
  if (!app.classList.contains('bar-tucked') || !state) return null;
  const pane = panesEl[state.activePane];
  const r = pane && $('.viewport', pane).getBoundingClientRect();
  return r && r.width > 0 ? r.x + (r.width - LANGUETTE_W) / 2 : null;
}

// Cache les favoris qui dépassent ; » apparaît s'il en manque, ou s'il n'y a aucun favori (popup vide).
// Les favoris s'arrêtent avant la languette : ceux d'après passent dans ».
function layoutFavBar() {
  const chipsEl = [...favBarEl.children];
  chipsEl.forEach((el) => { el.hidden = false; });
  favMore.hidden = false;
  const stop = languetteLeft();
  const room = stop === null ? null : Math.max(0, Math.floor(stop - 8 - favMore.offsetWidth - 14 - favBarEl.getBoundingClientRect().left));
  const max = room === null ? '' : `${room}px`;
  if (favBarEl.style.maxWidth !== max) favBarEl.style.maxWidth = max;
  const right = favBarEl.getBoundingClientRect().right;
  favHidden = chipsEl.filter((el) => el.getBoundingClientRect().right > right + 0.5).map((el) => el.dataset.name);
  chipsEl.forEach((el) => { el.hidden = favHidden.includes(el.dataset.name); });
  favMore.hidden = chipsEl.length > 0 && !favHidden.length;
}
new ResizeObserver(layoutFavBar).observe(favBarEl);

async function updateFavBar() {
  if (state.favBarKey === favBarKey) return;
  favBarKey = state.favBarKey;
  const items = await api.favBar();
  fill(favBarEl, items.map(favChip));
  layoutFavBar();
}

function renderStatus() {
  // Pendant qu'on fait glisser le volume, ne pas recréer la barre (le curseur serait lâché).
  if (volumeDragging) return;
  const s = state.status;
  // Seules les extensions épinglées (★ dans la popup des extensions) ont leur pastille : leur logo,
  // ou leur nom court si elles n'en ont pas. Le numéro (Alt+n) reste dans l'info-bulle.
  const chips = state.exts.filter((e) => e.pinned).map((e) => h('button', {
    type: 'button',
    class: `chip ext${e.enabled ? '' : ' off'}`,
    title: `${e.name}${e.enabled ? '' : t(' (désactivée)')}${e.error ? ` : ${e.error}` : ''} · Alt+${e.n}`,
    onclick: (ev) => api.extPopup(e.n, ev.currentTarget.getBoundingClientRect().right),
  }, e.icon ? h('img', { class: 'ext-icon', src: e.icon, alt: e.alias }) : e.alias, e.enabled ? null : ' ⏸',
  // Pastille de l'extension (chrome.action.setBadgeText), à sa couleur.
  e.badge && e.enabled ? extBadge(e) : null));
  fill($('#status'), [
    favSearch,
    favBarEl,
    favMore,
    s.mode === 'TTY' ? h('span', {}, 'TTY') : null,
    s.split ? h('span', {}, t('split · écran {n}', { n: state.activePane + 1 })) : null,
    s.zoom !== 100 ? h('button', { type: 'button', class: 'pill zoom', title: t('Revenir à 100 % (Ctrl+0)'), onclick: () => api.resetZoom() }, t('zoom {zoom} %', { zoom: s.zoom })) : null,
    h('span', { class: 'grow' }),
    state.audio.show ? player(state.audio) : null,
    appsGroup(),
    chips,
    h('button', {
      type: 'button',
      id: 'ext-chip',
      class: 'chip',
      title: t('Extensions (Ctrl+Maj+E)'),
      onclick: () => openPanel('ext'),
    }, puzzleIcon()),
    dlChip(),
    // Réglages (mode nuit/jour compris), à la place de l'ancien bouton du thème.
    h('button', {
      type: 'button',
      id: 'settings-chip',
      class: 'chip',
      title: t('Réglages (settings)'),
      onclick: () => run('settings', { echo: false }),
    }, gearIcon()),
  ]);
  favMore.title = favHidden.length ? t('Autres favoris') : t('Favoris (Ctrl+Maj+B)');
  favSearch.title = t('Chercher dans les favoris');
  updateFavBar();
  layoutFavBar();
}

// Bouton ↓ : l'icône plonge quand un téléchargement commence, et un liseré vert fait le tour du
// bouton à mesure que le dernier téléchargement avance. Le bouton est recréé à chaque état :
// l'animation reprend où elle en était grâce à un délai négatif.
const DL_START_MS = 900;
function dlChip() {
  const last = state.lastDownload;
  const since = last ? Date.now() - last.startedAt : Infinity;
  const started = since < DL_START_MS;
  const progress = last && last.progress !== null ? last.progress : null;
  const chip = h('button', {
    type: 'button',
    id: 'dl-chip',
    class: `chip${state.downloads ? ' busy' : ''}${started ? ' started' : ''}${progress !== null ? ' progress' : ''}`,
    title: t('Téléchargements (Ctrl+J)'),
    onclick: () => openPanel('dl'),
  }, downloadIcon(), state.downloads ? ` ${state.downloads}` : null);
  if (started) chip.style.setProperty('--dl-delay', `-${since}ms`);
  if (progress !== null) chip.style.setProperty('--p', progress.toFixed(3));
  return chip;
}

// ------------------------------------------------ WhatsApp, Messages, Discord

// Flèche ⌃ (le tiroir des applis, avec un point rouge si une appli non épinglée a du nouveau),
// puis les applis épinglées. Pendant qu'on glisse une appli du tiroir, sa place est marquée.
let appsHover = null; // { id, index }

function appsGroup() {
  const m = state.messengers;
  if (!m) return null;
  const byId = Object.fromEntries(m.apps.map((a) => [a.id, a]));
  const hidden = m.apps.some((a) => a.unread);
  const pinned = m.pinned.filter((id) => byId[id] && !(appsHover && appsHover.id === id));
  const items = pinned.map((id) => appChip(byId[id], m.open === id));
  if (appsHover) items.splice(appsHover.index, 0, h('span', { class: 'app-slot' }));
  return h('span', { id: 'apps-group' },
    h('button', {
      type: 'button',
      id: 'apps-chip',
      class: `apps-arrow${hidden ? ' unread' : ''}`,
      title: t('Applis : WhatsApp, Messages, Gmail, Chat, Discord'),
      'aria-label': t('Applis : WhatsApp, Messages, Gmail, Chat, Discord'),
      onclick: () => openPanel('apps'),
    }, chevronIcon(m.trayOpen)),
    items,
    h('span', { class: 'apps-sep' }));
}

function appChip(a, open) {
  const unread = a.unread > 0 ? t('{n} non lus', { n: a.unread }) : a.unread < 0 ? t('nouveaux messages') : '';
  return h('button', {
    type: 'button',
    class: `chip app${open ? ' open' : ''}`,
    'data-app': a.id,
    title: `${a.name}${unread ? ` · ${unread}` : ''} (« ${a.id} »)`,
    onclick: (e) => api.messenger(a.id, e.currentTarget.getBoundingClientRect().right),
    oncontextmenu: (e) => {
      e.preventDefault();
      api.messengerMenu(a.id);
    },
  }, messengerIcon(a.id), a.unread > 0 ? h('span', { class: 'app-badge' }, a.unread > 99 ? '99+' : a.unread) : a.unread < 0 ? h('span', { class: 'app-badge dot' }) : null);
}

// Place d'une appli lâchée à l'abscisse x : parmi les épinglées, juste après la flèche au plus à gauche.
function appsIndexAt(id, x) {
  const chipsEl = [...document.querySelectorAll('#apps-group .chip.app')].filter((el) => el.dataset.app !== id);
  return chipsEl.filter((el) => {
    const r = el.getBoundingClientRect();
    return x > r.left + r.width / 2;
  }).length;
}

api.on('ui:apps-hover', (hv) => {
  const next = hv ? { id: hv.id, index: appsIndexAt(hv.id, hv.x) } : null;
  if (JSON.stringify(next) === JSON.stringify(appsHover)) return;
  appsHover = next;
  renderStatus();
});

api.on('ui:apps-drop', (d) => {
  api.messengerPin(d.id, appsIndexAt(d.id, d.x));
  appsHover = null;
  renderStatus();
});

// Commande « whatsapp » : le tiroir s'ouvre au-dessus de l'icône épinglée, sinon de la flèche.
api.on('ui:messenger', (id) => {
  const b = document.querySelector(`#apps-group .chip.app[data-app="${id}"]`) || $('#apps-chip');
  api.messenger(id, b ? b.getBoundingClientRect().right : undefined);
});
