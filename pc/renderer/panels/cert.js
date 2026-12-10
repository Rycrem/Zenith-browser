'use strict';

// Popup du cadenas de la barre d'adresse : le certificat du site affiché.

$('#open').addEventListener('click', () => window.panel.act('open'));
$('#copy').addEventListener('click', () => window.panel.act('copy'));

function render(d) {
  $('#title').textContent = d.title;
  $('#host').textContent = d.host;
  $('#summary').textContent = d.summary;
  $('#summary').className = `summary ${d.state}`;
  const rows = d.rows || [];
  $('#rows').replaceChildren(
    ...rows.map(([k, v]) => h('div', { class: 'crow' }, h('span', { class: 'k' }, k), h('span', { class: 'v' }, v))),
    // Chaîne de l'autorité racine jusqu'au site, comme dans Chrome.
    d.chain && d.chain.length > 1 ? h('div', { class: 'chain' }, [...d.chain].reverse().map((c, i) => {
      const el = h('div', {}, i ? '└ ' : '', c);
      el.style.paddingLeft = `${Math.max(0, i - 1) * 12}px`;
      return el;
    })) : '',
  );
  $('#actions').hidden = !rows.length;
  $('#open').textContent = d.labels.open;
  $('#copy').textContent = d.labels.copy;
  window.panel.size($('#pop').offsetHeight);
}

window.panel.onData(render);
