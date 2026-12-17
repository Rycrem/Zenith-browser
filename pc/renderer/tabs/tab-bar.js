'use strict';

// Une barre d'onglets par écran : en split, elle se divise comme le terminal, chaque côté avec
// ses onglets, son + et ses flèches (page précédente / suivante de l'onglet affiché).
const groups = [...document.querySelectorAll('.tab-group')].map((el) => ({ el, strip: $('.tab-strip', el), prev: $('.tab-prev', el), next: $('.tab-next', el), shownId: null }));
groups.forEach((g, i) => {
  const plus = $('.new-tab', g.el);
  plus.addEventListener('click', () => api.newTab(i));
  // Clic droit sur + : les onglets fermés récemment.
  plus.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    api.recentMenu();
  });
  g.prev.addEventListener('click', () => api.navTab(i, -1));
  g.next.addEventListener('click', () => api.navTab(i, 1));
  // La molette fait défiler les onglets de côté.
  g.strip.addEventListener('wheel', (e) => {
    if (!e.deltaY || e.deltaX) return;
    e.preventDefault();
    g.strip.scrollBy({ left: e.deltaY });
  }, { passive: false });
});

// Boutons précédent / suivant de la souris sur l'interface (terminal, barres) : comme dans une page.
document.addEventListener('mouseup', (e) => {
  if (e.button !== 3 && e.button !== 4) return;
  e.preventDefault();
  api.mouseNav(e.button === 3 ? -1 : 1, Date.now());
});

// La séparation des deux barres tombe sur celle des écrans.
function alignTabGroups() {
  fitTabs();
  const g = groups[0].el;
  if (!state || state.panes.length < 2) {
    g.style.flex = '';
    return;
  }
  const edge = $('.pane-resizer').getBoundingClientRect().left;
  g.style.flex = `0 0 ${Math.max(80, Math.round(edge - g.getBoundingClientRect().left))}px`;
}

// Un onglet trop étroit pour son titre (sous MINI_W) n'affiche que l'icône de son site et ×.
// Sa largeur vient de la place dans la barre, pas de son contenu : on peut la mesurer telle quelle.
const MINI_W = 90;
function fitTabs() {
  if (tabDrag) return;
  for (const el of document.querySelectorAll('#tabbar .tab')) el.classList.toggle('mini', !el.classList.contains('active') && el.getBoundingClientRect().width < MINI_W);
}

// Glisser un onglet : il suit la souris de gauche à droite, et ses voisins s'écartent doucement
// pour ouvrir la place où il sera posé ; un contour glisse vers les bords de cette place.
// Lâché, l'onglet glisse dans la place. En split, il peut aussi passer dans l'autre écran ;
// tiré vers le bas, il part dans sa propre fenêtre, et lâché sur la barre d'une autre fenêtre, il y entre.
const TAB_SLIDE_MS = 400;
let tabDrag = null; // { id, side, el, strip, startX, startY, moved, from, pos, w, others, center, min, max, into, detached, dropping }

function slotShift(d, i) {
  if (d.from < i && i <= d.pos) return -d.w;
  if (d.pos <= i && i < d.from) return d.w;
  return 0;
}

function startTabDrag(e, tb) {
  if (e.button !== 0 || tabDrag || e.target.closest('.close, .speaker')) return;
  const el = e.currentTarget;
  const strip = el.parentNode;
  const els = [...strip.querySelectorAll('.tab')];
  const r = el.getBoundingClientRect();
  const sr = strip.getBoundingClientRect();
  const from = els.indexOf(el);
  const d = {
    id: tb.id,
    side: tb.side,
    el,
    strip,
    startX: e.clientX,
    startY: e.clientY,
    moved: false,
    from,
    pos: from,
    w: r.width + 4,
    others: els.map((x) => {
      const b = x.getBoundingClientRect();
      return { el: x, center: b.left + b.width / 2, w: b.width + 4 };
    }),
    center: r.left + r.width / 2,
    min: sr.left - r.left,
    max: sr.right - r.right,
  };
  tabDrag = d;
  // Une fois le glissement commencé, la souris reste à cette fenêtre même au-dessus d'une autre
  // (onglet détaché) ; sur le body, qui reste quand la barre se redessine.
  const capture = (ev) => {
    try {
      document.body.setPointerCapture(ev.pointerId);
    } catch {}
  };
  const cleanup = () => {
    for (const g of groups) g.strip.classList.remove('drop-into');
    strip.classList.remove('sorting');
    el.classList.remove('dragging');
    el.style.transform = '';
    d.others.forEach((o) => {
      o.el.style.transform = '';
      o.el.classList.remove('drop-l', 'drop-r');
    });
  };
  const move = (ev) => {
    // Détaché : sa fenêtre suit la souris (le processus principal la déplace).
    // Bouton déjà relâché sans pointerup reçu : la fenêtre est posée au lieu de rester collée.
    if (d.detached && !ev.buttons) return void up(ev);
    if (d.detached) return void api.dragTabWindow(ev.screenX, ev.screenY);
    const raw = ev.clientX - d.startX;
    // Tiré vers le bas de plus de 5 % de la hauteur de l'écran, l'onglet part dans sa propre
    // fenêtre, placée sous la souris. Seul dans la sienne, c'est elle qui bouge, dès le départ.
    const alone = state.tabs.length === 1;
    if (ev.clientY - d.startY > screen.availHeight * 0.05 || (alone && Math.hypot(raw, ev.clientY - d.startY) > 5)) {
      d.detached = true;
      capture(ev);
      cleanup();
      tabDrag = null; // la barre se redessine sans lui
      api.detachTab(d.id, ev.screenX, ev.screenY, alone ? ev.clientX : groups[0].strip.getBoundingClientRect().left + 40, alone ? ev.clientY : 18);
      return;
    }
    if (!d.moved && Math.abs(raw) < 5) return;
    if (!d.moved) {
      d.moved = true;
      capture(ev);
      el.classList.add('dragging');
      strip.classList.add('sorting');
    }
    // En split, au-dessus de la barre de l'autre écran : l'onglet passera dans cet écran, à la
    // place sous la souris ; sa barre s'entoure de la couleur d'accent.
    const other = state.panes.length > 1 ? groups[1 - d.side] : null;
    const gr = other && other.el.getBoundingClientRect();
    const into = !!gr && ev.clientX >= gr.left && ev.clientX <= gr.right && ev.clientY >= gr.top - 20 && ev.clientY <= gr.bottom + 20;
    if (other) other.strip.classList.toggle('drop-into', into);
    d.into = into ? { idx: 1 - d.side, pos: [...other.strip.querySelectorAll('.tab')].filter((x) => { const b = x.getBoundingClientRect(); return b.left + b.width / 2 < ev.clientX; }).length } : null;
    el.style.transform = `translateX(${into ? raw : Math.min(Math.max(raw, d.min), d.max)}px)`;
    // Sa place : après chaque voisin dont la souris a dépassé le milieu (même hors de la barre,
    // pour pouvoir le poser tout au bout).
    const c = d.center + raw;
    const pos = into ? d.from : d.others.filter((o, i) => i !== d.from && o.center < c).length;
    if (pos === d.pos) return;
    d.pos = pos;
    const rest = d.others.filter((o, i) => i !== d.from);
    d.others.forEach((o, i) => {
      if (i === d.from) return;
      const s = slotShift(d, i);
      o.el.style.transform = s ? `translateX(${s}px)` : '';
      o.el.classList.toggle('drop-r', pos !== d.from && o === rest[pos - 1]);
      o.el.classList.toggle('drop-l', pos !== d.from && o === rest[pos]);
    });
  };
  const up = (ev) => {
    if (d.detached && ev.type === 'blur') return; // la fenêtre détachée peut prendre le focus
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('blur', up);
    if (d.detached) return void api.dropTab(d.id, ev.screenX, ev.screenY);
    if (!d.moved) {
      tabDrag = null;
      return;
    }
    // Le clic qui suit le glissement ne doit pas changer d'onglet.
    window.addEventListener('click', (x) => x.stopPropagation(), { capture: true, once: true });
    // Lâché hors de la fenêtre : dans la barre d'une autre fenêtre, ou dans une nouvelle.
    if (ev.type === 'pointerup' && (ev.clientX < 0 || ev.clientY < 0 || ev.clientX > innerWidth || ev.clientY > innerHeight)) {
      tabDrag = null;
      cleanup();
      api.dropTab(d.id, ev.screenX, ev.screenY);
      renderTabs();
      return;
    }
    if (d.into) {
      tabDrag = null;
      cleanup();
      api.moveTabToPane(d.id, d.into.idx, d.into.pos);
      renderTabs();
      return;
    }
    d.dropping = true;
    const lo = Math.min(d.from, d.pos);
    const hi = Math.max(d.from, d.pos);
    const slot = d.others.slice(lo, hi + 1).filter((o, k) => lo + k !== d.from).reduce((sum, o) => sum + o.w, 0);
    el.classList.add('settling');
    el.style.transform = `translateX(${d.pos > d.from ? slot : -slot}px)`;
    setTimeout(() => {
      tabDrag = null;
      if (d.pos !== d.from) {
        const offset = state.tabs.findIndex((x) => x.side === d.side);
        api.moveTab(d.id, offset + (d.pos > d.from ? d.pos + 1 : d.pos));
      }
      renderTabs();
    }, TAB_SLIDE_MS);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('blur', up);
}

// Un onglet d'une autre fenêtre glisse au-dessus de la barre (x : position de la souris, null
// quand il s'en va) : la barre visée s'entoure de la couleur d'accent et un trait marque sa
// place, que le processus principal garde pour le relâchement.
let hoverMark = null;
api.on('ui:tab-hover', (x) => {
  for (const g of groups) g.strip.classList.remove('drop-into');
  if (hoverMark) hoverMark.classList.remove('drop-l', 'drop-r');
  hoverMark = null;
  if (x === null || !state) return;
  const split = state.panes.length > 1;
  const side = split && x >= groups[1].el.getBoundingClientRect().left ? 1 : 0;
  const g = groups[side];
  g.strip.classList.add('drop-into');
  const els = [...g.strip.querySelectorAll('.tab')];
  const pos = els.filter((el) => { const b = el.getBoundingClientRect(); return b.left + b.width / 2 < x; }).length;
  hoverMark = els[pos] || els[pos - 1] || null;
  if (hoverMark) hoverMark.classList.add(els[pos] ? 'drop-l' : 'drop-r');
  const sideTabs = state.tabs.filter((tb) => tb.side === side || !split);
  const at = sideTabs[pos] ? state.tabs.indexOf(sideTabs[pos]) : sideTabs.length ? state.tabs.indexOf(sideTabs[sideTabs.length - 1]) + 1 : state.tabs.length;
  api.tabHoverPos(at, side);
});

// Aperçu d'un onglet survolé (réglage « preview ») : après state.preview secondes sur l'onglet,
// ou tout de suite en passant d'un onglet à l'autre quand un aperçu est déjà affiché.
let previewTimer = null;
let previewShown = false;
function previewOff() {
  clearTimeout(previewTimer);
  previewTimer = null;
  if (!previewShown) return;
  previewShown = false;
  api.tabPreviewHide();
}
function previewOn(id) {
  const now = previewShown;
  previewOff();
  if (!state || state.preview === null || state.preview === undefined) return;
  previewTimer = setTimeout(() => {
    // La barre a pu être redessinée pendant l'attente : l'onglet est retrouvé par son numéro.
    const el = document.querySelector(`#tabbar .tab[data-id="${id}"]`);
    if (tabDrag || !el || !el.matches(':hover')) return;
    const r = el.getBoundingClientRect();
    previewShown = true;
    api.tabPreview(id, { x: r.x, y: r.y, width: r.width, height: r.height });
  }, now ? 0 : state.preview * 1000);
}
window.addEventListener('blur', previewOff);

// Onglet qui vient d'entrer depuis une autre fenêtre : il se pose avec une petite animation.
let arrivedId = null;
api.on('ui:tab-arrived', (id) => {
  arrivedId = id;
  setTimeout(() => { if (arrivedId === id) arrivedId = null; }, 700);
});

// Clic molette sur un onglet : la barre est redessinée à chaque changement d'un onglet (titre,
// chargement, son), souvent entre l'appui et le relâchement ; auxclick ne partirait alors pas.
// L'onglet est retrouvé par son numéro au relâchement.
let middleId = null;
document.addEventListener('mouseup', (e) => {
  if (e.button !== 1 || middleId === null) return;
  const el = e.target.closest && e.target.closest('#tabbar .tab');
  if (el && el.dataset.id === String(middleId)) api.closeTab(middleId);
  middleId = null;
});

// Clic molette sur l'onglet qui sert de barre de titre (Windows, seul onglet) : reçu du système.
api.on('ui:middle-click', (x, y) => {
  const el = document.elementFromPoint(x, y);
  const tab = el && el.closest('#tabbar .tab');
  if (tab) api.closeTab(Number(tab.dataset.id));
});

// La barre est redessinée à chaque changement d'état : un rond tout neuf repartirait de zéro avant
// la fin de son tour. Son animation est calée sur l'horloge, il reprend là où l'ancien en était.
const SPIN_MS = 700; // durée d'un tour (tab-spin, style.css)
function spinner() {
  const el = h('span', { class: 'spin', 'aria-label': t('chargement…') });
  el.style.animationDelay = `-${Date.now() % SPIN_MS}ms`;
  return el;
}

function tabEl(tb, shown) {
  return h(
    'div',
    {
      class: `tab${shown ? ' active' : ''}${tb.private ? ' private' : ''}${tb.id === arrivedId ? ' arrived' : ''}${state.windowHandle ? ' handle' : ''}`,
      'data-id': tb.id,
      // Clic molette : ferme l'onglet (au relâchement, voir middleId).
      onmousedown: (e) => {
        if (e.button !== 1) return;
        e.preventDefault();
        middleId = tb.id;
      },
      onpointerdown: (e) => {
        previewOff();
        startTabDrag(e, tb);
      },
      onmouseenter: () => previewOn(tb.id),
      onmouseleave: previewOff,
      // Tout l'onglet se clique, bords compris.
      onclick: (e) => { if (!e.target.closest('.close, .speaker')) api.tab(tb.id); },
    },
    h('button', { type: 'button', class: 'label', title: state.preview == null ? tb.title : null },
      h('span', { class: 'n' }, `[${tb.n}]`),
      // Sans icône (ou si elle ne charge pas) : celle de Zenith.
      tb.loading ? spinner() : h('img', { class: 'favicon', src: tb.favicon || 'zenith.png', alt: '', onerror: (e) => { if (!e.target.src.endsWith('zenith.png')) e.target.src = 'zenith.png'; } }),
      h('span', { class: 'text' }, tb.title)),
    tb.audible || tb.muted ? h('button', {
      type: 'button',
      class: `speaker${tb.muted ? ' muted' : ''}`,
      title: tb.muted ? t('Remettre le son de l\'onglet') : t('Couper le son de l\'onglet'),
      onclick: (e) => {
        e.stopPropagation();
        api.tabMute(tb.id);
      },
    }, speaker(tb.muted)) : null,
    h('button', { type: 'button', class: 'close', 'aria-label': t('Fermer l\'onglet {n}', { n: tb.n }), onclick: () => api.closeTab(tb.id) }, '×'),
  );
}

// Onglet ouvert, fermé ou affiché : les largeurs changent en douceur (FLIP), le nouvel onglet
// part de rien. Les onglets rétrécis sont choisis une fois l'animation finie.
const TAB_RESIZE_MS = 180;
function animateTabWidths(before) {
  for (const el of document.querySelectorAll('#tabbar .tab')) {
    if (el.classList.contains('arrived')) continue;
    const from = before.has(el.dataset.id) ? before.get(el.dataset.id) : 0;
    const to = el.getBoundingClientRect().width;
    if (Math.abs(from - to) < 1) continue;
    el.animate([{ flex: `0 0 ${from}px`, minWidth: 0 }, { flex: `0 0 ${to}px`, minWidth: 0 }], { duration: TAB_RESIZE_MS, easing: 'ease-out' });
  }
  setTimeout(fitTabs, TAB_RESIZE_MS + 20);
}

function renderTabs() {
  if (tabDrag && tabDrag.moved) return; // rendu à la fin du glissement
  const before = new Map([...document.querySelectorAll('#tabbar .tab')].map((el) => [el.dataset.id, el.getBoundingClientRect().width]));
  const split = state.panes.length > 1;
  groups.forEach((g, i) => {
    g.el.classList.toggle('active', split && i === state.activePane);
    if (i > 0 && !split) {
      fill(g.strip, []);
      g.shownId = null;
      return;
    }
    const shownId = state.panes[i].tabId;
    const list = state.tabs.filter((tb) => tb.side === i);
    fill(g.strip, list.map((tb) => tabEl(tb, tb.id === shownId)));
    // L'onglet affiché reste visible dans sa barre : encore une fois quand un nouvel onglet a
    // fini de s'élargir, sinon il serait poussé hors de la barre.
    if (shownId !== g.shownId) {
      g.shownId = shownId;
      const show = () => {
        const el = $('.tab.active', g.strip);
        if (el) el.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      };
      show();
      setTimeout(show, TAB_RESIZE_MS + 20);
    }
  });
  // Onglet survolé fermé ou déplacé : son aperçu s'en va.
  if (previewShown && !document.querySelector('#tabbar .tab:hover')) previewOff();
  fitTabs();
  // Au premier rendu (lancement), rien à animer.
  if (before.size) animateTabWidths(before);
  renderUrlBars();
}

function renderPanes() {
  content.classList.toggle('split', state.panes.length > 1);
  state.panes.forEach((p, i) => {
    const pane = panesEl[i];
    const viewport = $('.viewport', pane);
    pane.classList.toggle('active', i === state.activePane);
    // Navigation privée d'un seul écran (split) : son écran et son terminal passent en violet.
    for (const el of [pane, cols[i].el]) {
      if (p.private && !state.private) el.dataset.private = '1';
      else delete el.dataset.private;
    }
    cols[i].el.classList.toggle('active', i === state.activePane);
    viewport.classList.toggle('has-screen', !!p.screen);
    viewport.classList.toggle('page', !p.screen && p.page);
    // Barre au-dessus des DevTools collées à la page : on peut les détacher ou les fermer à la souris.
    let bar = $('.devbar', viewport);
    if (!bar) {
      bar = h('div', { class: 'devbar' },
        h('span', { class: 'dim' }, 'DevTools'),
        h('span', { class: 'grow' }),
        h('button', { type: 'button', class: 'detach', title: t('Détacher dans une fenêtre (devtools detach)'), onclick: () => api.devtools('detach') }, '⇱'),
        h('button', { type: 'button', class: 'close', title: t('Fermer les DevTools (F12)'), onclick: () => api.devtools('close') }, '✕'));
      viewport.append(bar);
    }
    bar.hidden = !p.dev;
    fill($('.pane-bar', pane), state.panes.length > 1 ? [
      h('span', { class: 'pane-title' }, t('écran {n} · {title}', { n: i + 1, title: p.title })),
      h('button', { type: 'button', class: 'pane-close', title: t('Fermer l\'écran {n} (split off {n})', { n: i + 1 }), onclick: (ev) => { ev.stopPropagation(); run(`split off ${i + 1}`); } }, '✕'),
    ] : []);
    const screen = $('.screen', pane);
    const key = getLang() + JSON.stringify(p.screen);
    if (screen.dataset.key !== key) {
      screen.dataset.key = key;
      fill(screen, p.screen ? renderScreen(p.screen) : []);
      screen.scrollTop = p.screen && p.screen.kind === 'ai' ? screen.scrollHeight : 0;
      // La réponse finie, le curseur attend la suite de la discussion.
      const reply = $('.ai-reply textarea', screen);
      if (reply && i === state.activePane && !app.classList.contains('term-hidden')) reply.focus();
    }
  });
}
