'use strict';

applyStaticLabels();
renderPs1();
print([{ t: t('Zenith prêt. Ctrl+K revient ici, Ctrl+L vide le terminal, Ctrl+² le cache, Échap rend la main à la page.'), c: 'dim' }]);
api.ready();
focusBar();

// Un clic dans l'interface ferme le volet des réponses.
document.addEventListener('mousedown', () => {
  if (state && state.outputTab != null) api.closeOutput();
}, true);
