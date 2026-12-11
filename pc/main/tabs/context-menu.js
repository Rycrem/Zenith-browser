'use strict';

const { Menu, clipboard } = require('electron');
const { t } = require('../../../commons/i18n');
const state = require('../state');
const tabList = require('./tabs');
const navigation = require('./navigation');
const split = require('../split/split');
const output = require('../terminal/output');
const devtools = require('../devtools/devtools');
const commands = require('../terminal/commands');

// Image dans l'image : la vidéo sous la souris (YouTube et d'autres posent un calque au-dessus,
// le clic droit ne la voit pas), sinon, sur une vidéo d'un cadre intégré, la plus grande du cadre.
const findVideo = (x, y, any) => `(() => {
  const at = document.elementsFromPoint(${x}, ${y}).find((e) => e.tagName === 'VIDEO');
  if (at || !${any}) return at || null;
  const all = [...document.querySelectorAll('video')].filter((v) => v.readyState > 0 && v.clientWidth > 0);
  return all.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] || null;
})()`;

// null : pas de vidéo ; 'on' : une vidéo est déjà en image dans l'image ; 'off' sinon.
const pipState = (frame, x, y, any) => frame.executeJavaScript(`(() => {
  const v = ${findVideo(x, y, any)};
  return v ? (document.pictureInPictureElement ? 'on' : 'off') : null;
})()`).catch(() => null);

// Un geste de l'utilisateur (le clic du menu) est nécessaire pour ouvrir la fenêtre.
function togglePip(frame, x, y, any) {
  frame.executeJavaScript(`(() => {
    if (document.pictureInPictureElement) return document.exitPictureInPicture();
    const v = ${findVideo(x, y, any)};
    if (!v) return;
    v.disablePictureInPicture = false;
    return v.requestPictureInPicture();
  })()`, true).catch(() => {});
}

async function showContextMenu(tab, p) {
  const wc = tab.view.webContents;
  const frame = p.frame && !p.frame.isDestroyed?.() ? p.frame : wc.mainFrame;
  const [x, y, any] = [Math.round(p.x), Math.round(p.y), p.mediaType === 'video'];
  const pip = await pipState(frame, x, y, any);
  if (wc.isDestroyed()) return;
  const items = [
    { label: t('Précédent'), click: () => navigation.goBack(tab) },
    { label: t('Suivant'), enabled: wc.navigationHistory.canGoForward(), click: () => navigation.goForward(tab) },
    { label: t('Recharger'), click: () => wc.reload() },
    { type: 'separator' },
  ];
  if (p.linkURL) {
    items.push(
      { label: t('Ouvrir le lien dans un nouvel onglet'), click: () => tabList.createTab({ url: p.linkURL, background: true, opener: tab }) },
      { label: t('Ouvrir le lien dans l\'autre écran'), click: () => split.openInOtherPane(p.linkURL) },
      { label: t('Copier l\'adresse du lien'), click: () => clipboard.writeText(p.linkURL) },
      { label: t('Télécharger le lien'), click: () => wc.downloadURL(p.linkURL) },
      { type: 'separator' },
    );
  }
  if (p.mediaType === 'image' && p.srcURL) {
    items.push(
      { label: t('Enregistrer l\'image (dans Téléchargements)'), click: () => wc.downloadURL(p.srcURL) },
      { label: t('Ouvrir l\'image dans un nouvel onglet'), click: () => tabList.createTab({ url: p.srcURL, background: true, opener: tab }) },
      { label: t('Copier l\'image'), click: () => wc.copyImageAt(p.x, p.y) },
      { label: t('Copier l\'adresse de l\'image'), click: () => clipboard.writeText(p.srcURL) },
      { type: 'separator' },
    );
  }
  if (pip) {
    items.push(
      { label: pip === 'on' ? t('Quitter l\'image dans l\'image') : t('Image dans l\'image'), click: () => togglePip(frame, x, y, any) },
      { type: 'separator' },
    );
  }
  if ((p.mediaType === 'video' || p.mediaType === 'audio') && p.srcURL && !p.srcURL.startsWith('blob:')) {
    items.push(
      { label: p.mediaType === 'video' ? t('Enregistrer la vidéo (dans Téléchargements)') : t('Enregistrer le son (dans Téléchargements)'), click: () => wc.downloadURL(p.srcURL) },
      { label: p.mediaType === 'video' ? t('Copier l\'adresse de la vidéo') : t('Copier l\'adresse du son'), click: () => clipboard.writeText(p.srcURL) },
      { type: 'separator' },
    );
  }
  if (p.isEditable) {
    items.push({ role: 'cut', label: t('Couper') }, { role: 'copy', label: t('Copier') }, { role: 'paste', label: t('Coller') }, { type: 'separator' });
  } else if (p.selectionText) {
    const text = p.selectionText.trim();
    items.push(
      { role: 'copy', label: t('Copier') },
      { label: t('Rechercher « {text} »', { text: `${text.slice(0, 30)}${text.length > 30 ? '…' : ''}` }), click: () => commands.runCommand(`brows ${text}`) },
      { type: 'separator' },
    );
  }
  items.push(
    { label: t('Ajouter aux favoris…'), click: () => output.focusTerminal('add ', true) },
    { label: t('Code source de la page'), click: () => tabList.createTab({ url: `view-source:${tab.url}` }) },
    { type: 'separator' },
    { label: t('Inspecter'), click: () => devtools.openDevtools(tab, p.x, p.y) },
  );
  Menu.buildFromTemplate(items).popup({ window: state.win });
}

Object.assign(module.exports, { showContextMenu });
