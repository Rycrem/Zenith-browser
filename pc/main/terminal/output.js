'use strict';

const state = require('../state');
const K = require('../../../commons/shortcuts');

function print(lines) {
  if (state.win && !state.win.isDestroyed()) state.win.webContents.send('term:print', lines);
}

// Caché, le terminal le reste (la page garde le clavier), sauf avec open : nouvel onglet, Ctrl+K,
// Ctrl+D ou une question qui attend une réponse.
function focusTerminal(prefill, open = false) {
  if (!state.win) return;
  state.win.webContents.focus();
  state.win.webContents.send('term:focus', prefill, open);
}

// Ctrl+² (la touche sous Échap) : cache ou montre le terminal.
function toggleTerminal() {
  if (!state.win) return;
  state.win.webContents.focus();
  state.win.webContents.send('term:toggle');
}

// Cacher / montrer le terminal (Ctrl+² par défaut), lu à la main dans l'interface comme dans les
// pages : la touche sous Échap a un caractère différent selon le clavier (² en AZERTY, ` en QWERTY).
function isToggleKey(input) {
  if (input.type !== 'keyDown') return false;
  return K.effective(state.settings.data.shortcuts)['toggle-terminal'].some((k) => K.matches(input, k));
}

Object.assign(module.exports, { print, focusTerminal, toggleTerminal, isToggleKey });
