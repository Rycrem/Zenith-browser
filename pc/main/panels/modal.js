'use strict';

const state = require('../state');
const { popupWindow } = require('./popup-window');

const WIDTH = 460;

// Question oui/non au milieu de la fenêtre, aux couleurs de Zenith : la boîte du système ne suit
// ni l'accent, ni le mode nuit ou jour, ni la navigation privée. Vaut true pour le bouton principal,
// false pour Annuler, Échap ou la fenêtre fermée. Avec des champs (fields : [{ name, label, type }]),
// vaut leurs valeurs ({ name: texte }) ou null. parent : la fenêtre à couvrir (sinon celle de Zenith).
function confirmModal({ title, message, detailLabel, details, fields, ok, cancel, parent }) {
  if (state.modal && !state.modal.win.isDestroyed()) state.modal.win.close();
  return new Promise((resolve) => {
    const host = parent && !parent.isDestroyed() ? parent : state.win;
    const b = host.getContentBounds();
    const place = (height) => ({ x: b.x + Math.round((b.width - WIDTH) / 2), y: b.y + Math.max(40, Math.round((b.height - height) / 3)), width: WIDTH, height });
    const mw = popupWindow('modal.html', { ...place(160), parent: host, modal: true });
    let answer = false;
    let values = null;
    state.modal = {
      win: mw,
      place,
      answer(yes, got) {
        answer = yes;
        values = got;
        if (!mw.isDestroyed()) mw.close();
      },
    };
    mw.webContents.once('did-finish-load', () => mw.webContents.send('panel:data', { title, message, detailLabel, details, fields, ok, cancel }));
    mw.on('closed', () => {
      if (state.modal && state.modal.win === mw) state.modal = null;
      if (!fields) return resolve(answer);
      resolve(answer && values && typeof values === 'object' ? Object.fromEntries(fields.map((f) => [f.name, String(values[f.name] ?? '')])) : null);
    });
  });
}

function modalAction(action, arg) {
  state.modal.answer(action === 'ok', arg);
}

// La hauteur arrive avec le contenu : la fenêtre s'affiche à sa taille, sans sauter.
function modalSize(height) {
  const m = state.modal;
  m.win.setBounds(m.place(Math.min(Math.max(Math.ceil(height), 80), 480)));
  if (!m.win.isVisible()) m.win.show();
}

Object.assign(module.exports, { confirmModal, modalAction, modalSize });
