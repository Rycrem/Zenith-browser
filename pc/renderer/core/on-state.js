'use strict';

// ------------------------------------------------ rendu de l'état

// En split, la barre d'adresse de la barre d'onglets passe au-dessus du terminal du premier écran ;
// celle du second écran y est déjà.
function placeUrlBar() {
  const { form, input } = urlBars[0];
  const target = state.panes.length > 1 ? $('#url-row .url-cell[data-pane="0"]') : $('#tabbar');
  if (form.parentNode === target) return;
  const focused = document.activeElement === input;
  target.append(form);
  if (focused) input.focus();
}

// Bouton vert « update » quand le démarrage a trouvé une mise à jour.
function renderUpdate() {
  const btn = $('.update-btn');
  btn.hidden = state.update == null;
  if (btn.hidden) return;
  btn.replaceChildren('↑ update', ...(state.update ? [' ', h('b', {}, state.update)] : []));
  btn.title = state.update ? t('installer la version {version}', { version: state.update }) : t('installer la mise à jour');
}

let shownOutput = null;
api.on('state', (s) => {
  state = s;
  // Volet des réponses : ses lignes dès qu'il s'ouvre ; fermé si on change d'onglet.
  if (s.outputTab != null && s.outputTab !== s.panes[s.activePane].tabId) api.closeOutput();
  else if (s.outputTab !== shownOutput && s.outputTab != null) refreshOutput();
  shownOutput = s.outputTab;
  if (s.lang && s.lang !== getLang()) {
    setLang(s.lang);
    applyStaticLabels();
  }
  document.documentElement.style.setProperty('--accent', s.accent);
  document.documentElement.dataset.mode = s.light ? 'jour' : 'nuit';
  document.documentElement.dataset.platform = s.platform;
  if (s.private) document.documentElement.dataset.private = '1';
  else delete document.documentElement.dataset.private;
  $('.logo').textContent = s.private ? t('Zenith · privé') : 'Zenith';
  app.classList.toggle('split', s.panes.length > 1);
  placeUrlBar();
  placeTerms();
  renderTabs();
  renderPanes();
  renderStatus();
  renderPs1();
  renderUpdate();
  requestAnimationFrame(sendRects);
});
