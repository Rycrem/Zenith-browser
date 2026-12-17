'use strict';

// Barre de commande au-dessus de la page. L'interface en reste le cerveau : ce qu'on tape part vers
// sa ligne de commande (historique, prédiction, Tab, Entrée…), elle renvoie l'invite, la prédiction
// en gris et, quand elle la change elle-même (Tab, ↑, Entrée), la ligne.
const input = $('#input');
const send = (action, arg) => window.panel.act(action, arg);
const sendInput = () => send('input', { value: input.value, start: input.selectionStart, end: input.selectionEnd });
const UPDATE_ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19.5V5"/><path d="M4.5 12 12 4.5l7.5 7.5"/></svg>';
let ghostFull = '';
let mode = null;

function homeIcon() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'pill-icon');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z');
  svg.append(p);
  return svg;
}

const ghostShown = () => ghostFull.length > input.value.length && ghostFull.toLowerCase().startsWith(input.value.toLowerCase());
function renderGhost() {
  $('#ghost').replaceChildren(...(ghostShown() ? [h('span', { class: 'typed' }, input.value), ghostFull.slice(input.value.length)] : []));
}

window.panel.onData((d) => {
  if (d.focusInput) return input.focus();
  if (d.insert != null) {
    input.setRangeText(d.insert, input.selectionStart, input.selectionEnd, 'end');
    input.focus();
    renderGhost();
    return sendInput();
  }
  const root = document.documentElement;
  root.style.setProperty('--accent', d.accent);
  if (d.light) root.dataset.mode = 'jour';
  else delete root.dataset.mode;
  if (d.private) root.dataset.private = '1';
  else delete root.dataset.private;
  // En revenant, la barre remonte en fondu.
  const entering = d.mode === 'bar' && mode !== 'bar';
  mode = d.mode;
  const body = document.body.classList;
  body.toggle('tab', d.mode === 'tab');
  body.toggle('open', !!d.open);
  body.toggle('asking', !!d.asking);
  body.toggle('faded', !!d.faded || entering);
  if (entering && !d.faded) requestAnimationFrame(() => requestAnimationFrame(() => mode === 'bar' && body.remove('faded')));

  const ps1 = $('#ps1');
  if (d.asking) ps1.replaceChildren(h('span', { class: 'warn' }, d.asking), h('span', { class: 'acc' }, '❯'));
  else {
    // Le logo du site (la maison à l'accueil), sans son adresse : le texte indicatif « Commande » suit.
    const icon = d.favicon ? h('img', { class: 'pill-icon', src: d.favicon, alt: '', onerror: (e) => e.target.remove() }) : d.home ? homeIcon() : null;
    ps1.replaceChildren(...(icon ? [icon] : []));
  }
  input.placeholder = d.labels.placeholder;
  $('#question').textContent = d.question || '';

  const up = $('#update');
  up.hidden = !d.update;
  $('#bar').classList.toggle('has-update', !!d.update);
  if (d.update) {
    if (!up.firstChild) up.innerHTML = UPDATE_ARROW;
    up.title = d.update;
    up.setAttribute('aria-label', d.update);
  }
  $('#tuck').hidden = !d.tuck;
  for (const [id, label] of [['history', d.labels.history], ['tuck', d.labels.tuck], ['tab', d.labels.open]]) {
    $(`#${id}`).title = label;
    $(`#${id}`).setAttribute('aria-label', label);
  }

  if (d.value) {
    input.value = d.value.v;
    input.setSelectionRange(d.value.start, d.value.end);
  }
  ghostFull = d.ghost || '';
  renderGhost();
});

input.addEventListener('input', () => {
  // Un collage sur plusieurs lignes reste une seule commande.
  if (/[\r\n]/.test(input.value)) {
    const pos = input.selectionStart;
    input.value = input.value.replace(/\r?\n/g, ' ');
    input.setSelectionRange(pos, pos);
  }
  renderGhost();
  sendInput();
});

// Les touches du terminal partent vers l'interface ; les autres restent celles du champ.
input.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.altKey || e.metaKey;
  const atEnd = input.selectionStart === input.value.length && input.selectionEnd === input.selectionStart;
  const mine = e.key === 'Enter' || e.key === 'Escape' || (e.key === 'Tab' && !mod)
    || (!mod && (e.key === 'ArrowUp' || e.key === 'ArrowDown'))
    || (!mod && (e.key === 'ArrowRight' || e.key === 'End') && atEnd && ghostShown())
    || ((e.key === 'c' || e.key === 'C') && e.ctrlKey && !e.shiftKey && input.selectionStart === input.selectionEnd);
  if (!mine) return;
  e.preventDefault();
  sendInput();
  send('key', { key: e.key, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey });
});

input.addEventListener('focus', () => send('focus', true));
input.addEventListener('blur', () => send('focus', false));
$('#bar').addEventListener('mousedown', (e) => {
  if (e.target === input || e.target.closest('button')) return;
  e.preventDefault();
  input.focus();
});
// Clic droit, comme dans le Terminal Windows : copie la sélection, sinon colle le presse-papier.
$('#bar').addEventListener('contextmenu', (e) => {
  e.preventDefault();
  send('context', input.value.slice(input.selectionStart, input.selectionEnd));
});
$('#history').addEventListener('click', () => {
  send('history');
  input.focus();
});
// Le résumé de la mise à jour s'affiche, puis Entrée dans la barre répond oui et la lance.
$('#update').addEventListener('click', () => {
  send('update');
  input.focus();
});
$('#tuck').addEventListener('click', () => send('tuck'));
$('#tab').addEventListener('click', () => send('open'));
