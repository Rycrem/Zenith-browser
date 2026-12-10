'use strict';

const fav = require('../../../commons/favorites');
const { t } = require('../../../commons/i18n');
const state = require('../state');
const ui = require('../window/ui');
const panels = require('../panels/panels');
const screens = require('../terminal/screens');
const questions = require('../terminal/questions');
const favImport = require('./import');
const icons = require('./icons');

// Enregistre les favoris et met à jour ce qui les affiche : accueil, liste des favoris, popup.
function saveFavorites() {
  state.favorites.save();
  // Un favori ajouté depuis un onglet ouvert prend tout de suite le logo de cet onglet.
  for (const tab of state.tabs) if (!tab.private && tab.favicon) icons.remember(tab.url, tab.favicon);
  for (const tab of state.tabs) {
    if (!tab.screen) continue;
    try {
      if (tab.screen.kind === 'home') screens.showHome(tab);
      else if (tab.screen.kind === 'fav') showFav(tab, tab.screen.folder);
    } catch {
      showFav(tab, ''); // le dossier affiché n'existe plus
    }
  }
  panels.sendPanel('fav');
  ui.sendState();
}

// Un logo de favori vient d'arriver : la liste « fav » affichée se redessine.
function refreshFavScreens() {
  for (const tab of state.tabs) {
    if (tab.screen && tab.screen.kind === 'fav') {
      try {
        showFav(tab, tab.screen.folder);
      } catch {
        // dossier disparu : saveFavorites s'en occupe
      }
    }
  }
}

function showFav(tab, folder) {
  const tree = state.favorites.data.tree;
  const node = folder ? fav.getNode(tree, folder) : tree;
  if (!node || node.type !== 'folder') throw new Error(t('dossier introuvable : {folder}', { folder }));
  const prefix = folder ? fav.splitPath(folder).join('/') : '';
  const rows = fav.flatten(node, prefix);
  const numbered = [];
  rows.forEach((r) => {
    if (r.type === 'link') {
      numbered.push({ kind: 'url', url: r.url, path: r.path });
      r.n = numbered.length;
      r.icon = icons.iconFor(r.url);
    }
  });
  screens.setScreen(tab, { kind: 'fav', folder: prefix, rows, counts: fav.countAll(node) }, numbered);
}

// Barre des favoris (barre du bas) : le premier niveau, dans l'ordre de la popup.
// favBarKey change quand elle est à redessiner ; l'interface demande alors favBar(), logos compris.
function favBar() {
  return fav.ordered(state.favorites.data.tree).map((c) => (c.type === 'folder'
    ? { type: 'folder', name: c.name, count: fav.allLinks(c).length }
    : { type: 'link', name: c.name, url: c.url, icon: icons.iconFor(c.url) }));
}

function favBarKey() {
  const top = fav.ordered(state.favorites.data.tree).map((c) => [c.type, c.name, c.url || fav.allLinks(c).length]);
  const known = state.siteIcons ? Object.values(state.siteIcons.data.hosts).filter(Boolean).length : 0;
  return `${JSON.stringify(top)}|${known}`;
}

function favPathArg(tab, arg) {
  // Accepte un chemin ou le numéro affiché dans « fav ».
  if (/^\d+$/.test(arg) && tab.numberedKind === 'fav') {
    const item = tab.numbered[Number(arg) - 1];
    if (item) return item.path;
  }
  return arg;
}

async function favCommand(tab, args, say) {
  const tree = state.favorites.data.tree;
  const sub = args[0];
  if (sub === 'rm' || sub === 'del') {
    if (!args[1]) throw new Error(t('fav rm <chemin | n>'));
    const target = favPathArg(tab, args.slice(1).join(' '));
    const node = fav.getNode(tree, target);
    if (!node) throw new Error(t('favori introuvable : {path}', { path: target }));
    const question = node.type === 'folder' ? t('supprimer le dossier {path}/ et son contenu ?', { path: target }) : t('supprimer {path} ?', { path: target });
    questions.ask(say, question, async (s) => {
      state.lastUndo = fav.removeFavorite(tree, target);
      saveFavorites();
      s(t('  ✓ supprimé (undo pour annuler)'), 'ok');
      ui.sendState();
    });
    return;
  }
  if (sub === 'import') return favImport.importCommand(tab, args.slice(1).join(' '), say);
  if (sub === 'mv') {
    if (args.length < 3) throw new Error(t('fav mv <chemin> <destination>'));
    const node = fav.moveFavorite(tree, favPathArg(tab, args[1]), args[2]);
    saveFavorites();
    say(t('  ✓ {name} déplacé vers {dest}', { name: node.name, dest: args[2] }), 'ok');
  } else if (sub === 'rename') {
    if (args.length < 3) throw new Error(t('fav rename <chemin> <nouveau nom>'));
    fav.renameFavorite(tree, favPathArg(tab, args[1]), args[2]);
    saveFavorites();
    say(t('  ✓ renommé en {name}', { name: args[2] }), 'ok');
  }
  // Liste « fav » déjà affichée dans l'onglet : redessinée après mv / rename.
  if (['mv', 'rename'].includes(sub)) {
    if (tab.screen && tab.screen.kind === 'fav') showFav(tab, tab.screen.folder);
    return;
  }
  // « fav » : la popup des favoris au-dessus de la barre du bas ; « fav dossier » : ce dossier seul.
  const folder = args.join(' ');
  if (folder) {
    const node = fav.getNode(tree, folder);
    if (!node || node.type !== 'folder') throw new Error(t('dossier introuvable : {folder}', { folder }));
  }
  const panel = state.panel && !state.panel.win.isDestroyed() ? state.panel : null;
  if (panel && panel.kind === 'fav') panel.win.close();
  panels.togglePanel('fav', 0, folder ? { folder: fav.splitPath(folder).join('/') } : undefined);
}

Object.assign(module.exports, { saveFavorites, showFav, favCommand, refreshFavScreens, favBar, favBarKey });
