'use strict';

// Volet des réponses : les lignes du terminal de l'onglet, la dernière réponse en bas.
window.panel.onData((d) => {
  if (d.closing) return document.body.classList.add('closing');
  const box = $('#lines');
  box.replaceChildren(...d.map((l) => h('div', { class: l.c || '' }, l.t)));
  box.scrollTop = box.scrollHeight;
});
$('#close').addEventListener('click', () => window.panel.act('close'));
$('#veil').addEventListener('mousedown', () => window.panel.act('close'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.panel.act('close');
});
