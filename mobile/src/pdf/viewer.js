'use strict';

// Lecteur de PDF des onglets (pdf.js), servi par TabsPlugin.java sous https://appassets.androidplatform.net/pdf/.
// Le PDF lui-même vient de /pdf/data/<jeton> : Zenith le télécharge (avec les cookies du site) ou lit le fichier.
const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.mjs');
const { t, setLang } = require('../../../commons/i18n');

const q = new URLSearchParams(location.search);
setLang(q.get('lang'));
const $ = (id) => document.getElementById(id);
const say = (text) => { $('msg').textContent = text; };

$('out').setAttribute('aria-label', t('zoom -'));
$('in').setAttribute('aria-label', t('zoom +'));
$('fit').setAttribute('aria-label', t('ajuster à la largeur'));
$('dl').setAttribute('aria-label', t('Télécharger'));
if (q.get('name')) document.title = q.get('name');
say(t('Ouverture du PDF…'));

async function main() {
  globalThis.pdfjsLib = pdfjsLib;
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.js';
  // pdf_viewer.mjs lit globalThis.pdfjsLib en se chargeant : import après.
  const { EventBus, PDFLinkService, PDFViewer } = await import('pdfjs-dist/legacy/web/pdf_viewer.mjs');
  const data = `data/${encodeURIComponent(q.get('t') || '')}`;
  if (q.get('dl') === '1') {
    $('dl').href = `${data}?dl=1`;
    $('dl').hidden = false;
  }

  const eventBus = new EventBus();
  const linkService = new PDFLinkService({ eventBus });
  const box = $('box');
  const viewer = new PDFViewer({ container: box, viewer: $('viewer'), eventBus, linkService });
  linkService.setViewer(viewer);

  const task = pdfjsLib.getDocument({ url: data, cMapUrl: 'cmaps/', cMapPacked: true, standardFontDataUrl: 'standard_fonts/', wasmUrl: 'wasm/', iccUrl: 'iccs/', isEvalSupported: false });
  task.onPassword = (update, reason) => {
    const pass = prompt(reason === pdfjsLib.PasswordResponses.INCORRECT_PASSWORD ? t('Mot de passe incorrect, réessayer :') : t('Ce PDF est protégé par un mot de passe :'));
    if (pass === null) task.destroy();
    else update(pass);
  };
  const doc = await task.promise;
  say('');
  const pages = () => { $('pages').textContent = `${viewer.currentPageNumber} / ${doc.numPages}`; };
  eventBus.on('pagesinit', () => { viewer.currentScaleValue = 'page-width'; pages(); });
  eventBus.on('pagechanging', pages);
  viewer.setDocument(doc);
  linkService.setDocument(doc);
  const meta = await doc.getMetadata().catch(() => null);
  const title = meta && meta.info && meta.info.Title;
  if (title && String(title).trim()) document.title = String(title).trim();

  $('out').onclick = () => viewer.updateScale({ steps: -1 });
  $('in').onclick = () => viewer.updateScale({ steps: 1 });
  $('fit').onclick = () => { viewer.currentScaleValue = 'page-width'; };
  window.addEventListener('resize', () => { if (viewer.currentScaleValue === 'page-width') viewer.currentScaleValue = 'page-width'; });

  // Zoom à deux doigts : la page grossit en direct (CSS), puis pdf.js la redessine nette à la fin.
  const el = $('viewer');
  const dist = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  let pinch = null;
  box.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 2) return;
    const x = (e.touches[0].clientX + e.touches[1].clientX) / 2;
    const y = (e.touches[0].clientY + e.touches[1].clientY) / 2;
    pinch = { d: dist(e), s: 1, x, y };
    el.style.transformOrigin = `${x + box.scrollLeft}px ${y + box.scrollTop}px`;
  }, { passive: true });
  box.addEventListener('touchmove', (e) => {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    pinch.s = dist(e) / pinch.d;
    el.style.transform = `scale(${pinch.s})`;
  }, { passive: false });
  box.addEventListener('touchend', (e) => {
    if (!pinch || e.touches.length >= 2) return;
    const { s, x, y } = pinch;
    pinch = null;
    el.style.transform = '';
    if (Math.abs(s - 1) > 0.02) viewer.updateScale({ scaleFactor: s, origin: [x, y] });
  });
}

main().catch((e) => say(t('PDF illisible : {err}', { err: (e && e.message) || e })));
