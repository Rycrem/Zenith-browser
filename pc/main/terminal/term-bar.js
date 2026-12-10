'use strict';

const { screen, Menu } = require('electron');
const { t } = require('../../../commons/i18n');
const state = require('../state');

// Barre de commande cachée après une recherche (réglages › Terminal, commande « term »).
// Les pages étant au-dessus de l'interface, celle-ci ne voit pas la souris passer sur elles :
// tant qu'elle le demande, on regarde ici si la souris s'approche du bas de la fenêtre.
const STATUS_H = 28; // barre du bas
const ZONE = 90; // hauteur, au-dessus de la barre du bas, où la souris fait revenir la barre
const DELAYS = [3, 5, 10];

function settings() {
  const d = state.settings.data;
  return { auto: d.termAutoHide !== false, delay: DELAYS.includes(d.termHideDelay) ? d.termHideDelay : 5, hover: d.termHover !== false };
}

function watch(on) {
  const w = state.current();
  clearInterval(w.termWatch);
  w.termWatch = null;
  w.termNear = false;
  if (!on) return;
  w.termWatch = setInterval(() => {
    const win = w.win;
    if (!win || win.isDestroyed()) {
      clearInterval(w.termWatch);
      w.termWatch = null;
      return;
    }
    const p = screen.getCursorScreenPoint();
    const b = win.getContentBounds();
    const bottom = b.y + b.height - STATUS_H;
    const near = win.isFocused() && p.x >= b.x && p.x < b.x + b.width && p.y < b.y + b.height && p.y >= bottom - ZONE;
    if (near === w.termNear) return;
    w.termNear = near;
    win.webContents.send('term:near', near);
  }, 100);
}

// Menu ⋮ de la barre : les actions des raccourcis, au-dessus du bouton.
function moreMenu(x, y) {
  const run = (id) => () => {
    const fn = require('../window/menu').action(id);
    if (fn) fn();
  };
  const cmd = (line) => () => require('./commands').runCommand(line);
  const light = require('../window/theme').isLight();
  Menu.buildFromTemplate([
    { label: t('Nouvel onglet'), click: run('new-tab') },
    { label: t('Navigation privée'), click: run('private') },
    { type: 'separator' },
    { label: t('Favoris'), click: run('favorites') },
    { label: t('Historique'), click: run('history') },
    { label: t('Téléchargements'), click: run('downloads') },
    { label: t('Extensions'), click: run('extensions') },
    { type: 'separator' },
    { label: state.panes.length > 1 ? t('Fermer le split') : t('Deux écrans (split)'), click: run('split') },
    { label: t('Chercher dans la page'), click: run('find') },
    { label: light ? t('Mode nuit') : t('Mode jour'), click: cmd(light ? 'mode nuit' : 'mode jour') },
    { label: t('Réglages'), click: run('settings') },
  ]).popup({ window: state.win, x: Math.round(x), y: Math.round(y) });
}

// « term auto on|off », « term delay 3|5|10 », « term hover on|off ».
function termCommand(args, say) {
  const d = state.settings.data;
  const [sub, val] = [String(args[0] || '').toLowerCase(), String(args[1] || '').toLowerCase()];
  const onOff = val === 'on' ? true : val === 'off' ? false : null;
  if (sub === 'auto' && onOff !== null) {
    d.termAutoHide = onOff;
    say(onOff ? t('  ✓ la barre de commande se cache après une recherche') : t('  ✓ la barre de commande reste affichée'), 'ok');
  } else if (sub === 'hover' && onOff !== null) {
    d.termHover = onOff;
    say(onOff ? t('  ✓ la barre revient quand la souris s\'approche du bas') : t('  ✓ la barre revient avec le chevron au-dessus de la barre du bas'), 'ok');
  } else if (sub === 'delay' && DELAYS.includes(Number(val))) {
    d.termHideDelay = Number(val);
    say(t('  ✓ fondu au plus tard {s} s après la recherche', { s: val }), 'ok');
  } else {
    say(t('  term auto on|off · term delay 3|5|10 · term hover on|off'), 'dim');
    return;
  }
  state.settings.save();
}

Object.assign(module.exports, { settings, watch, moreMenu, termCommand, DELAYS });
