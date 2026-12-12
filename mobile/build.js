'use strict';

// Construit www/ (servi par Capacitor) : l'interface en un seul fichier, avec le code commun de ../commons.
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const out = path.join(__dirname, 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
esbuild.buildSync({
  entryPoints: [path.join(__dirname, 'src', 'app.js')],
  bundle: true,
  outfile: path.join(out, 'app.js'),
  platform: 'browser',
  format: 'iife',
  target: ['chrome100'],
  minify: process.argv.includes('--minify'),
  logLevel: 'warning',
  logOverride: { 'duplicate-object-key': 'silent' }, // doublons anciens de commons/i18n.js, sans effet
});
for (const f of ['index.html', 'style.css']) fs.copyFileSync(path.join(__dirname, 'src', f), path.join(out, f));

// Lecteur de PDF des onglets (pdf.js) : www/pdf/, servi aux onglets par TabsPlugin.java.
const pdfOut = path.join(out, 'pdf');
const pdfjs = path.dirname(require.resolve('pdfjs-dist/package.json'));
esbuild.buildSync({
  entryPoints: [path.join(__dirname, 'src', 'pdf', 'viewer.js')],
  bundle: true,
  outfile: path.join(pdfOut, 'viewer.js'),
  platform: 'browser',
  format: 'iife',
  target: ['chrome100'],
  minify: process.argv.includes('--minify'),
  logLevel: 'warning',
  logOverride: { 'duplicate-object-key': 'silent' },
});
for (const f of ['viewer.html', 'viewer.css']) fs.copyFileSync(path.join(__dirname, 'src', 'pdf', f), path.join(pdfOut, f));
// .js plutôt que .mjs : le type MIME est sûr.
fs.copyFileSync(path.join(pdfjs, 'legacy', 'build', 'pdf.worker.min.mjs'), path.join(pdfOut, 'pdf.worker.js'));
fs.copyFileSync(path.join(pdfjs, 'legacy', 'web', 'pdf_viewer.css'), path.join(pdfOut, 'pdf_viewer.css'));
for (const d of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) fs.cpSync(path.join(pdfjs, d), path.join(pdfOut, d), { recursive: true });
fs.cpSync(path.join(pdfjs, 'legacy', 'web', 'images'), path.join(pdfOut, 'images'), { recursive: true });
console.log('www/ prêt');
