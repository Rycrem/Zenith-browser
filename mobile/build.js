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
console.log('www/ prêt');
