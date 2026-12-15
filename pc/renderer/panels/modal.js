'use strict';

// Question au milieu de la fenêtre (installer une extension…) : Entrée ou le bouton principal
// acceptent, Échap ou Annuler refusent. Avec des champs (nom d'utilisateur, mot de passe), le bouton
// principal envoie leurs valeurs.

const values = () => Object.fromEntries([...document.querySelectorAll('#fields input')].map((i) => [i.name, i.value]));
$('#ok').addEventListener('click', () => window.panel.act('ok', values()));
$('#fields').addEventListener('submit', (e) => {
  e.preventDefault();
  window.panel.act('ok', values());
});
$('#cancel').addEventListener('click', () => window.panel.act('cancel'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.panel.act('cancel');
});

window.panel.onData((d) => {
  $('#message').textContent = d.message;
  $('#detail').replaceChildren(...(d.details || []).map((text) => {
    const li = document.createElement('li');
    li.textContent = text;
    return li;
  }));
  $('#detail').hidden = !(d.details || []).length;
  $('#detail-label').textContent = d.detailLabel || '';
  $('#detail-label').hidden = !d.detailLabel;
  if (d.title) $('#title').textContent = d.title;
  const fields = d.fields || [];
  $('#fields').replaceChildren(...fields.map((f) => h('label', {}, h('span', {}, f.label), h('input', { name: f.name, type: f.type === 'password' ? 'password' : 'text', autocomplete: 'off', spellcheck: 'false' }))),
    h('button', { type: 'submit', hidden: true }));
  $('#fields').hidden = !fields.length;
  $('#ok').textContent = d.ok;
  $('#cancel').textContent = d.cancel;
  (fields.length ? $('#fields input') : $('#ok')).focus();
  window.panel.size(document.querySelector('#pop').getBoundingClientRect().height);
});
