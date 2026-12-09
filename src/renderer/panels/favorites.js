'use strict';

// Popup des favoris : l'arbre (dossiers repliables) ou, en tapant, les favoris qui correspondent.
// Ouverte d'un dossier de la barre du bas (ou de ») : seulement ce dossier (data.prefix : son chemin),
// avec « Gérer les favoris… » pour la popup complète.

const filter = $('#filter');
let data = null;
let active = 0; // favori sélectionné au clavier, parmi ceux affichés
const opened = new Set(); // dossiers ouverts : tous refermés à la prochaine ouverture de la popup

// Même ordre que src/shared/favorites.js : celui choisi à la main, sinon dossiers d'abord puis alphabétique.
const sorted = (folder) => (folder.manual ? folder.children : [...folder.children].sort((a, b) => (a.type !== b.type ? (a.type === 'folder' ? -1 : 1) : a.name.localeCompare(b.name, 'fr'))));
const host = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};
const clean = (u) => String(u || '').replace(/#.*$/, '').replace(/\/$/, '');

// Logo du site (lu par le processus principal), sinon le point habituel.
function siteIcon(url) {
  const src = data.icons && data.icons[url];
  return src ? h('img', { class: 'icon site-icon', src, alt: '' }) : h('span', { class: 'icon' }, '·');
}

function open(url, newTab) {
  window.panel.act('open', { url, newTab });
}

function linkRow(l, sub, depth, path) {
  const newTab = (e) => e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1;
  const where = path || l.path;
  if (editing === where) return editRow(l, where, depth);
  return draggable(path, false, h('div', {
    class: `fav link${clean(l.url) === clean(data.current) ? ' here' : ''}`,
    title: `${l.url}\n${data.openTitle}`,
    'data-url': l.url,
    onclick: (e) => open(l.url, newTab(e)),
    onauxclick: (e) => e.button === 1 && open(l.url, true),
    oncontextmenu: (e) => showMenu(e, l, where),
    // Liste d'un dossier : la souris reste sur un favori, le sous-dossier ouvert à côté se ferme.
    onmouseenter: () => {
      clearTimeout(hoverTimer);
      if (!data.autoClose || !subOpen) return;
      hoverTimer = setTimeout(() => {
        subOpen = null;
        window.panel.act('unsub');
        render();
      }, HOVER_MS);
    },
    onmouseleave: () => clearTimeout(hoverTimer),
  }, indent(depth), siteIcon(l.url), h('span', { class: 'label' }, l.name), h('span', { class: 'sub' }, sub)));
}

// ------------------------------------------------ clic droit : nouvel onglet, copier le lien, modifier, supprimer

let editing = null; // chemin du favori en cours de modification

function closeMenu() {
  const m = $('#menu');
  if (m) m.remove();
}

function showMenu(e, l, path) {
  e.preventDefault();
  closeMenu();
  const item = (label, fn, cls) => h('button', { type: 'button', class: `item${cls ? ` ${cls}` : ''}`, onclick: () => { closeMenu(); fn(); } }, label);
  const menu = h('div', { id: 'menu', role: 'menu' },
    item(data.newTab, () => open(l.url, true)),
    item(data.copy, () => window.panel.act('copy', { path })),
    item(data.edit, () => { editing = path; render(); }),
    item(data.remove, () => window.panel.act('remove', { path }), 'danger'));
  document.body.append(menu);
  // Assez de place pour le menu sous la souris, quitte à agrandir la popup.
  const need = e.clientY + menu.offsetHeight + 4;
  if (need > innerHeight) window.panel.size(need);
  menu.style.left = `${Math.min(e.clientX, innerWidth - menu.offsetWidth - 4)}px`;
  menu.style.top = `${e.clientY}px`;
}

document.addEventListener('mousedown', (e) => { if (!e.target.closest('#menu')) closeMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#menu')) { e.stopPropagation(); closeMenu(); } }, true);

function editRow(l, path, depth) {
  const name = h('input', { class: 'edit-name', value: l.name, spellcheck: 'false' });
  const url = h('input', { class: 'edit-url', value: l.url, spellcheck: 'false' });
  const done = (save) => {
    editing = null;
    if (save) window.panel.act('edit', { path, name: name.value.trim(), url: url.value.trim() });
    render();
  };
  const form = h('form', { class: 'fav edit', onsubmit: (e) => { e.preventDefault(); done(true); } },
    indent(depth),
    h('div', { class: 'fields' }, name, url),
    h('button', { type: 'submit' }, data.ok),
    h('button', { type: 'button', onclick: () => done(false) }, data.cancel));
  form.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } });
  setTimeout(() => name.focus());
  return form;
}

// ------------------------------------------------ glisser-déposer (arbre seulement, pas en filtrant)

let dragPath = null;

function dropWhere(e, row, isFolder) {
  const r = row.getBoundingClientRect();
  const y = (e.clientY - r.top) / r.height;
  if (isFolder) return y < 0.25 ? 'before' : y > 0.75 ? 'after' : 'into';
  return y < 0.5 ? 'before' : 'after';
}

function clearDrop() {
  document.querySelectorAll('.drop-before, .drop-after, .drop-into').forEach((el) => el.classList.remove('drop-before', 'drop-after', 'drop-into'));
}

function draggable(path, isFolder, row) {
  if (!path) return row;
  row.draggable = true;
  row.dataset.path = path;
  row.addEventListener('dragstart', (e) => {
    dragPath = path;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', path);
    row.classList.add('dragging');
  });
  row.addEventListener('dragend', () => {
    dragPath = null;
    row.classList.remove('dragging');
    clearDrop();
  });
  row.addEventListener('dragover', (e) => {
    if (!dragPath || dragPath === path || path.toLowerCase().startsWith(`${dragPath.toLowerCase()}/`)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    clearDrop();
    row.classList.add(`drop-${dropWhere(e, row, isFolder)}`);
  });
  row.addEventListener('dragleave', () => row.classList.remove('drop-before', 'drop-after', 'drop-into'));
  row.addEventListener('drop', (e) => {
    if (!dragPath) return;
    e.preventDefault();
    const where = dropWhere(e, row, isFolder);
    const src = dragPath;
    clearDrop();
    if (where === 'into') opened.add(path);
    window.panel.act('move', { src, target: path, where });
  });
  return row;
}

const HOVER_MS = 400;
let hoverTimer = null;

// Liste d'un dossier de la barre : elle se ferme quand la souris la quitte un moment.
document.documentElement.addEventListener('mouseleave', () => data && data.autoClose && window.panel.act('leave'));
document.documentElement.addEventListener('mouseenter', () => data && data.autoClose && window.panel.act('stay'));

function indent(depth) {
  return depth ? h('span', { class: 'icon' }, '  '.repeat(depth)) : null;
}

// Liste d'un dossier de la barre (data.autoClose) : un sous-dossier s'ouvre dans une liste collée
// sur le côté, au clic ou quand la souris reste dessus. Dans la popup complète, il se déplie sur place.
let subOpen = null; // chemin du sous-dossier ouvert à côté

function openSide(path, row) {
  clearTimeout(hoverTimer);
  subOpen = path;
  window.panel.act('sub', { path, top: row.getBoundingClientRect().top });
  render();
}

function sideFolderRow(c, path) {
  const row = h('div', {
    class: `fav folder side${subOpen === path ? ' open' : ''}`,
    onclick: () => openSide(path, row),
    onmouseenter: () => {
      clearTimeout(hoverTimer);
      if (subOpen === path || dragPath) return;
      hoverTimer = setTimeout(() => openSide(path, row), HOVER_MS);
    },
    onmouseleave: () => clearTimeout(hoverTimer),
  }, h('span', { class: 'label' }, c.name), h('span', { class: 'sub' }, String(count(c))), h('span', { class: 'arrow' }, '›'));
  return draggable(path, true, row);
}

function treeRows(folder, prefix, depth, out) {
  for (const c of sorted(folder)) {
    const path = prefix ? `${prefix}/${c.name}` : c.name;
    if (c.type === 'folder' && data.autoClose) out.push(sideFolderRow(c, path));
    else if (c.type === 'folder') {
      const isOpen = opened.has(path);
      out.push(draggable(path, true, h('div', {
        class: 'fav folder',
        onclick: () => {
          clearTimeout(hoverTimer);
          if (isOpen) opened.delete(path);
          else opened.add(path);
          render();
        },
        // La souris reste sur un sous-dossier fermé : il s'ouvre seul.
        onmouseenter: () => {
          clearTimeout(hoverTimer);
          if (isOpen || dragPath) return;
          hoverTimer = setTimeout(() => {
            opened.add(path);
            render();
          }, HOVER_MS);
        },
        onmouseleave: () => clearTimeout(hoverTimer),
      }, indent(depth), h('span', { class: 'icon' }, isOpen ? '▾' : '▸'), h('span', { class: 'label' }, `${c.name}/`), h('span', { class: 'sub' }, String(count(c))))));
      if (isOpen) treeRows(c, path, depth + 1, out);
    } else out.push(linkRow(c, host(c.url), depth, path));
  }
  return out;
}

function count(folder) {
  return folder.children.reduce((n, c) => n + (c.type === 'folder' ? count(c) : 1), 0);
}

function matches(q) {
  const out = [];
  (function walk(folder, prefix) {
    for (const c of folder.children) {
      const path = prefix ? `${prefix}/${c.name}` : c.name;
      if (c.type === 'folder') walk(c, path);
      else if (`${path} ${c.url} ${c.title || ''}`.toLowerCase().includes(q)) out.push({ ...c, path });
    }
  })(data.tree, data.prefix);
  return out.map((l) => linkRow(l, l.path.includes('/') ? l.path.slice(0, l.path.lastIndexOf('/')) : host(l.url), 0));
}

function render() {
  const q = filter.value.trim().toLowerCase();
  let rows;
  if (!data.tree.children.length) rows = [h('div', { class: 'empty' }, data.empty)];
  else {
    rows = q ? matches(q) : treeRows(data.tree, data.prefix, 0, []);
    if (!rows.length) rows = [h('div', { class: 'empty' }, data.none)];
  }
  if (data.manage) rows.push(h('div', { class: 'fav manage', onclick: () => window.panel.act('manage') }, h('span', { class: 'icon' }, '☰'), h('span', { class: 'label' }, data.manage), h('span', { class: 'sub' }, 'Ctrl+Maj+B')));
  $('#tree').replaceChildren(...rows);
  const links = [...document.querySelectorAll('.fav.link')];
  active = Math.min(active, Math.max(0, links.length - 1));
  if (q && links[active]) links[active].classList.add('active');
  window.panel.size($('#pop').offsetHeight);
}

filter.addEventListener('input', () => {
  active = 0;
  render();
});

filter.addEventListener('keydown', (e) => {
  const links = [...document.querySelectorAll('.fav.link')];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!links.length) return;
    links.forEach((l) => l.classList.remove('active'));
    active = (active + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
    links[active].classList.add('active');
    links[active].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter' && links[active]) {
    open(links[active].dataset.url, e.ctrlKey || e.metaKey);
  }
});

window.panel.onData((d) => {
  data = d;
  $('#title').textContent = d.title;
  // Loupe : seulement le champ de recherche, sans titre. Sous-dossier : la liste seule.
  document.body.classList.toggle('search', !!d.search);
  document.body.classList.toggle('sub', !!d.sub);
  $('#hint').textContent = d.hint;
  filter.placeholder = d.filter;
  render();
  if (!editing) filter.focus();
});
