'use strict';

// Volet des réponses : les lignes du terminal de l'onglet, la dernière réponse en bas.
window.panel.onData((d) => {
  if (d.closing) return document.body.classList.add('closing');
  const box = $('#lines');
  box.replaceChildren(...d.map((l) => h('div', { class: l.c || '' }, l.t)));
  // La hauteur de ses lignes (le processus principal la limite), puis la dernière réponse en bas.
  window.panel.size(box.scrollHeight + 1);
  box.scrollTop = box.scrollHeight;
});
window.addEventListener('resize', () => {
  $('#lines').scrollTop = $('#lines').scrollHeight;
});
$('#close').addEventListener('click', () => window.panel.act('close'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.panel.act('close');
});
