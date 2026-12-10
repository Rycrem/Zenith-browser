'use strict';

// Notes de la version de package.json, tirées de commons/changelog.js, pour le texte de la
// Release GitHub : « update -v » les affiche dans la langue de l'appli.
// Usage : node scripts/release-notes.js [android] > notes.md
const app = process.argv[2] === 'android' ? 'android' : 'pc';
const { version } = require(app === 'android' ? '../mobile/package.json' : '../package.json');
const { exactNotes } = require('../commons/changelog');

const fr = exactNotes(version, 'fr', app) || [];
const en = exactNotes(version, 'en', app) || [];
process.stdout.write(['### Français', '', ...fr.map((n) => `- ${n}`), '', '### English', '', ...en.map((n) => `- ${n}`), ''].join('\n'));
