'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const fav = require('../commons/favorites');
const cmd = require('../commons/commands');
const search = require('../commons/search');
const crx = require('../commons/crx');

test('add crée les dossiers manquants', () => {
  const t = fav.emptyTree();
  const r = fav.addFavorite(t, 'cuisine/desserts/crepes', 'https://a.fr', 'Crêpes');
  assert.deepStrictEqual(r.createdFolders, ['cuisine', 'desserts']);
  assert.strictEqual(fav.getNode(t, 'cuisine/desserts/crepes').url, 'https://a.fr');
  const again = fav.addFavorite(t, 'cuisine/desserts/crepes', 'https://b.fr');
  assert.strictEqual(again.updated, true);
  assert.strictEqual(fav.allLinks(t).length, 1);
});

test('add sans dossier et refus des chemins vides', () => {
  const t = fav.emptyTree();
  fav.addFavorite(t, 'github', 'https://github.com');
  assert.strictEqual(fav.getNode(t, 'github').type, 'link');
  assert.throws(() => fav.addFavorite(t, '  /  ', 'x'));
  assert.throws(() => fav.addFavorite(t, 'github/x', 'x'), /pas un dossier/);
});

test('rm puis undo remet le favori à sa place', () => {
  const t = fav.emptyTree();
  fav.addFavorite(t, 'dev/a', 'https://a');
  fav.addFavorite(t, 'dev/b', 'https://b');
  const undo = fav.removeFavorite(t, 'dev/a');
  assert.strictEqual(fav.getNode(t, 'dev/a'), null);
  fav.restoreFavorite(t, undo);
  assert.strictEqual(fav.getNode(t, 'dev').children[0].name, 'a');
  assert.throws(() => fav.removeFavorite(t, 'nope'), /introuvable/);
});

test('mv dans un dossier, mv avec renommage, et pas dans soi-même', () => {
  const t = fav.emptyTree();
  fav.addFavorite(t, 'dev/github', 'https://github.com');
  fav.moveFavorite(t, 'dev/github', 'perso/');
  assert.ok(fav.getNode(t, 'perso/github'));
  fav.moveFavorite(t, 'perso/github', 'travail/gh');
  assert.ok(fav.getNode(t, 'travail/gh'));
  assert.throws(() => fav.moveFavorite(t, 'travail', 'travail/sous/'), /lui-même/);
  assert.ok(fav.getNode(t, 'travail/gh'));
});

test('rename et flatten trié dossiers d\'abord', () => {
  const t = fav.emptyTree();
  fav.addFavorite(t, 'zz', 'https://z');
  fav.addFavorite(t, 'dev/mdn', 'https://m');
  fav.renameFavorite(t, 'dev/mdn', 'docs');
  const flat = fav.flatten(t);
  assert.deepStrictEqual(flat.map((n) => n.path), ['dev', 'dev/docs', 'zz']);
  assert.strictEqual(fav.findByUrl(t, 'https://m/').path, 'dev/docs');
});

test('findByName : chemin ou nom unique, sans tenir compte de la casse', () => {
  const t = fav.emptyTree();
  fav.addFavorite(t, 'dev/Mon site', 'https://m');
  fav.addFavorite(t, 'a/doc', 'https://a');
  fav.addFavorite(t, 'b/doc', 'https://b');
  assert.strictEqual(fav.findByName(t, 'mon site').url, 'https://m');
  assert.strictEqual(fav.findByName(t, 'b/doc').url, 'https://b');
  assert.strictEqual(fav.findByName(t, 'doc'), null);
  assert.strictEqual(fav.findByName(t, 'dev'), null);
  assert.strictEqual(fav.findByName(t, 'inconnu'), null);
});

test('glisser-déposer : ordre manuel, dans un dossier, pas dans lui-même', () => {
  const t = fav.emptyTree();
  fav.addFavorite(t, 'a', 'https://a');
  fav.addFavorite(t, 'b', 'https://b');
  fav.addFavorite(t, 'dev/c', 'https://c');
  fav.reorderFavorite(t, 'b', 'dev', 'before');
  assert.deepStrictEqual(fav.flatten(t).map((n) => n.path), ['b', 'dev', 'dev/c', 'a']);
  assert.strictEqual(fav.reorderFavorite(t, 'a', 'dev', 'into'), 'dev/a');
  assert.deepStrictEqual(fav.flatten(t).map((n) => n.path), ['b', 'dev', 'dev/a', 'dev/c']);
  fav.reorderFavorite(t, 'dev/c', 'dev/a', 'before');
  assert.deepStrictEqual(fav.flatten(t).map((n) => n.path), ['b', 'dev', 'dev/c', 'dev/a']);
  assert.throws(() => fav.reorderFavorite(t, 'dev', 'dev/a', 'after'));
  fav.addFavorite(t, 'c', 'https://c2');
  assert.throws(() => fav.reorderFavorite(t, 'c', 'dev', 'into'));
  assert.ok(fav.getNode(t, 'c')); // remis en place après l'échec
});

test('alias et découpage des commandes', () => {
  assert.deepStrictEqual(cmd.tokenize('fav mv "mes trucs/a" b'), ['fav', 'mv', 'mes trucs/a', 'b']);
  assert.strictEqual(cmd.expandAlias('yt chats', { yt: 'brows youtube' }), 'brows youtube chats');
  assert.strictEqual(cmd.expandAlias('fav', { yt: 'x' }), 'fav');
});

test('searchQuery retrouve la recherche dans une page de résultats', () => {
  for (const engine of Object.values(cmd.ENGINES)) assert.strictEqual(cmd.searchQuery(engine.url('recette crêpes')), 'recette crêpes');
  assert.strictEqual(cmd.searchQuery('https://www.google.fr/search?q=meteo&hl=fr'), 'meteo');
  assert.strictEqual(cmd.searchQuery('https://html.duckduckgo.com/html/?q=chat&kl=fr-fr'), 'chat');
  for (const u of ['https://www.google.com/maps?q=paris', 'https://exemple.fr/?q=x', 'https://duckduckgo.com/', 'pas une url']) assert.strictEqual(cmd.searchQuery(u), null, u);
});

test('reconnaissance des adresses', () => {
  for (const s of ['github.com', 'https://x.y', 'localhost:3000', 'fr.wikipedia.org/wiki/Crêpe', '192.168.1.1']) {
    assert.ok(cmd.looksLikeUrl(s), s);
  }
  for (const s of ['recette crêpes', 'fav', 'hello']) assert.ok(!cmd.looksLikeUrl(s), s);
  assert.strictEqual(cmd.normalizeUrl('github.com'), 'https://github.com');
  assert.strictEqual(cmd.normalizeUrl('localhost:3000'), 'http://localhost:3000');
  assert.strictEqual(cmd.commonPrefix(['fav', 'find']), 'f');
});

test('lecture des résultats DuckDuckGo', () => {
  const html = fs.readFileSync(path.join(__dirname, 'fixtures/ddg.html'), 'utf8');
  const results = search.parseDuckDuckGoHtml(html);
  assert.strictEqual(results.length, 2);
  assert.deepStrictEqual(results[0], {
    title: 'Pâte à crêpes : la recette facile',
    url: 'https://www.marmiton.org/recettes/pate-a-crepes',
    desc: 'Farine, œufs & lait.',
  });
  assert.strictEqual(results[1].url, 'https://fr.wikipedia.org/wiki/Crêpe');
  assert.deepStrictEqual(search.parseNextPage(html), { q: 'recette crêpes', s: '10', dc: '11' });
});

test('crx3 vers zip et identifiant d\'extension', () => {
  const zip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]);
  const header = Buffer.alloc(12);
  header.write('Cr24', 0, 'ascii');
  header.writeUInt32LE(3, 4);
  header.writeUInt32LE(5, 8);
  const file = Buffer.concat([header, Buffer.alloc(5), zip]);
  assert.deepStrictEqual(crx.crxToZip(file), zip);
  assert.throws(() => crx.crxToZip(Buffer.from('nope nope nope nope')));
  const id = 'cjpalhdlnbpafiamejdnhcphjbkeiagm';
  assert.strictEqual(crx.extensionIdFrom(`https://chromewebstore.google.com/detail/ublock-origin/${id}`), id);
  assert.strictEqual(crx.extensionIdFrom(id), id);
  assert.strictEqual(crx.extensionIdFrom('ublock'), null);
  assert.strictEqual(crx.storeExtensionId(`https://chromewebstore.google.com/detail/ublock-origin/${id}?hl=fr`), id);
  assert.strictEqual(crx.storeExtensionId(`https://chrome.google.com/webstore/detail/${id}`), id);
  assert.strictEqual(crx.storeExtensionId(`https://example.com/detail/${id}`), null);
  assert.strictEqual(crx.storeExtensionId('https://chromewebstore.google.com/'), null);
});

test('une commande suivie de mots inattendus devient une recherche', () => {
  assert.strictEqual(cmd.acceptsArgs('home', ['depot']), false);
  assert.strictEqual(cmd.acceptsArgs('close', ['friends']), false);
  assert.strictEqual(cmd.acceptsArgs('close', ['2']), true);
  assert.strictEqual(cmd.acceptsArgs('tab', ['new']), true);
  assert.strictEqual(cmd.acceptsArgs('split', ['off']), true);
  assert.strictEqual(cmd.acceptsArgs('split', ['pea']), false);
  assert.strictEqual(cmd.acceptsArgs('brows', ['chat']), true);
  assert.strictEqual(cmd.acceptsArgs('devtools', ['detach']), true);
});

test('les notes de mise à jour couvrent la version du PC et celle de l\'APK', () => {
  const { CHANGELOG, exactNotes } = require('../commons/changelog');
  assert.ok(exactNotes(require('../package.json').version, 'fr', 'pc').length > 0);
  assert.ok(exactNotes(require('../mobile/package.json').version, 'fr', 'android').length > 0);
  assert.strictEqual(CHANGELOG.find((e) => e.app !== 'android').version, require('../package.json').version);
  assert.strictEqual(CHANGELOG.find((e) => e.app !== 'pc').version, require('../mobile/package.json').version);
});

test('les notes de mise à jour existent en anglais, autant qu\'en français', () => {
  const { CHANGELOG, notesFor } = require('../commons/changelog');
  for (const e of CHANGELOG) assert.strictEqual((e.en || []).length, e.notes.length, e.version);
  const pc = CHANGELOG.find((e) => e.app !== 'android');
  const android = CHANGELOG.find((e) => e.app !== 'pc');
  assert.deepStrictEqual(notesFor(pc.version, 'en').notes, pc.en);
  assert.deepStrictEqual(notesFor('0.0.0').notes, pc.notes);
  assert.deepStrictEqual(notesFor(android.version, 'en', 'android').notes, android.en);
});

test('t traduit en anglais, remplace les variables et revient au français', () => {
  const i18n = require('../commons/i18n');
  try {
    assert.strictEqual(i18n.t('aucun résultat'), 'aucun résultat');
    i18n.setLang('en');
    assert.strictEqual(i18n.getLang(), 'en');
    assert.strictEqual(i18n.t('aucun résultat'), 'no results');
    assert.strictEqual(i18n.t('pas de numéro {n} ici (1 à {max})', { n: 7, max: 3 }), 'no number 7 here (1 to 3)');
    assert.strictEqual(i18n.t('phrase sans traduction {x}', { x: 1 }), 'phrase sans traduction 1');
    assert.throws(() => fav.addFavorite(fav.emptyTree(), '', 'x'), /a name is needed/);
    i18n.setLang('de');
    assert.strictEqual(i18n.getLang(), 'fr');
  } finally {
    i18n.setLang('fr');
  }
});

test('chaque phrase passée à t() a sa traduction anglaise', () => {
  const { EN } = require('../commons/i18n');
  const files = [];
  const walk = (d) => {
    for (const f of fs.readdirSync(d)) {
      const p = path.join(d, f);
      if (fs.statSync(p).isDirectory()) walk(p);
      else if (p.endsWith('.js') && !p.endsWith('i18n.js')) files.push(p);
    }
  };
  for (const d of ['pc', 'commons', 'mobile/src']) if (fs.existsSync(path.join(__dirname, '..', d))) walk(path.join(__dirname, '..', d));
  const missing = [];
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/\b(?:t|tr|mark)\('((?:[^'\\]|\\.)*)'/g)) {
      const key = m[1].replace(/\\(.)/g, '$1');
      if (!Object.prototype.hasOwnProperty.call(EN, key)) missing.push(`${path.basename(f)} : ${key}`);
    }
  }
  for (const [, args, desc] of cmd.COMMANDS) {
    for (const key of [args, desc]) if (key && !Object.prototype.hasOwnProperty.call(EN, key)) missing.push(`commands.js : ${key}`);
  }
  assert.deepStrictEqual(missing, []);
});

test('notes d\'une Release GitHub : section de la langue, sinon les puces', () => {
  const { releaseNotes } = require('../commons/changelog');
  const body = '### Français\n\n- Nouveau A\n\n### English\n\n- New A\n\n## What\'s Changed\n* Titre de PR by @Rycrem in https://github.com/Rycrem/dev-brows/pull/19\n';
  assert.deepStrictEqual(releaseNotes(body, 'fr'), ['Nouveau A']);
  assert.deepStrictEqual(releaseNotes(body, 'en'), ['New A']);
  const old = '## What\'s Changed\n* README : remettre l\'installation by @Rycrem in https://github.com/Rycrem/dev-brows/pull/19\n\n**Full Changelog**: https://x';
  assert.deepStrictEqual(releaseNotes(old, 'en'), ['README : remettre l\'installation']);
  assert.deepStrictEqual(releaseNotes('', 'fr'), []);
});

test('import des favoris : Chromium, Firefox (.jsonlz4), export HTML, fusion sans doublons', () => {
  const b = require('../commons/bookmarks-import');
  const chrome = {
    roots: {
      bookmark_bar: { type: 'folder', name: 'Barre de favoris', children: [
        { type: 'url', name: 'GitHub', url: 'https://github.com/', date_added: '13300000000000000' },
        { type: 'folder', name: 'Dev/Web', children: [{ type: 'url', name: 'MDN', url: 'https://developer.mozilla.org/' }, { type: 'url', name: 'js', url: 'javascript:void(0)' }] },
      ] },
      other: { type: 'folder', name: 'Autres favoris', children: [{ type: 'url', name: 'Wiki', url: 'https://fr.wikipedia.org/' }] },
      synced: { type: 'folder', name: 'Mobile', children: [] },
    },
  };
  const c = b.fromChromium(chrome);
  assert.deepStrictEqual(c.map((n) => n.name), ['GitHub', 'Dev-Web', 'Autres favoris']);
  assert.deepStrictEqual(c[1].children.map((n) => n.name), ['MDN']);
  assert.strictEqual(new Date(c[0].addedAt).getUTCFullYear(), 2022);

  const ff = b.fromFirefox(b.mozLz4(Buffer.from('bW96THo0MAA5AwAA8SF7InR5cGUiOiAidGV4dC94LW1vei1wbGFjZS1jb250YWluZXIiLCAicm9vdCI6ICIbAP8Gc1Jvb3QiLCAiY2hpbGRyZW4iOiBbSgAdsnRvb2xiYXJGb2xkYwBCdGl0bIoAAhoAD2EAFwk+APg6TUROIFdlYiBEb2NzIiwgInVyaSI6ICJodHRwczovL2RldmVsb3Blci5tb3ppbGxhLm9yZy8iLCAiZGF0ZUFkZGVkIjogMTcwMAIAP30sIOAAFQXHAJFEZXYvT3V0aWyHAA8rARMJygBvR2l0SHVixAAAz2dpdGh1Yi5jb20vIpoACglPADdzZXBMAAHJAc86c29ydD04In1dfV1JAAoPDQID/wF1bmZpbGVkQm9va21hcmtzzAEAAyMAD8wBJOdXaWtpcFx1MDBlOWRpYb4ABM4Bs2ZyLndpa2lwZWRpyQEPyQAib21vYmlsZb8AAAIZAAu+AFBbXX1dfQ==', 'base64')).toString('utf8'));
  assert.deepStrictEqual(ff.map((n) => n.name), ['MDN Web Docs', 'Dev-Outils', 'Autres']);
  assert.deepStrictEqual(ff[1].children.map((n) => n.url), ['https://github.com/']);
  assert.throws(() => b.mozLz4(Buffer.from('pas un fichier')));

  const html = '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<DL><p>\n<DT><H3 ADD_DATE="1">Barre</H3>\n<DL><p>\n'
    + '<DT><A HREF="https://example.com/?a=1&amp;b=2" ADD_DATE="1700000000">Ex &amp; co</A>\n<DT><H3>Vide</H3>\n<DL><p>\n</DL><p>\n</DL><p>\n'
    + '<DT><A HREF="https://github.com/">GitHub</A>\n</DL><p>';
  const hb = b.fromHtml(html);
  assert.deepStrictEqual(hb.map((n) => n.name), ['Barre', 'GitHub']);
  assert.deepStrictEqual(hb[0].children, [{ type: 'link', name: 'Ex & co', url: 'https://example.com/?a=1&b=2', title: 'Ex & co', addedAt: 1700000000000 }]);
  assert.throws(() => b.fromHtml('<html>rien</html>'));

  const tree = { type: 'folder', name: '', children: [{ type: 'link', name: 'gh', url: 'https://github.com/' }] };
  assert.deepStrictEqual(b.mergeInto(tree, 'Chrome', c), { added: 2, skipped: 1 });
  const chromeFolder = tree.children.find((n) => n.name === 'Chrome');
  assert.deepStrictEqual(chromeFolder.children.map((n) => n.name), ['Dev-Web', 'Autres favoris']);
  assert.deepStrictEqual(b.mergeInto(tree, 'Chrome', c), { added: 0, skipped: 3 });
  assert.deepStrictEqual(b.mergeInto(tree, 'Firefox', [b.fromChromium(chrome)[0]]), { added: 0, skipped: 1 });
  assert.ok(!tree.children.some((n) => n.name === 'Firefox'));
});

test('config : export sans les clés, import validé', () => {
  const config = require('../commons/config');
  const tree = fav.emptyTree();
  fav.addFavorite(tree, 'dev/github', 'https://github.com', 'GitHub');
  const data = config.exportConfig({
    settings: { engine: 'google', aliases: { yt: 'brows youtube' }, aiKeys: { claude: 'secret' }, window: { x: 0 } },
    favorites: tree,
    extensions: [{ source: 'ublock', alias: 'ublock', enabled: true, pinned: false }],
    version: '0.1.24',
  });
  assert.ok(!('aiKeys' in data.settings) && !('window' in data.settings));
  const back = config.parseConfig(JSON.stringify(data));
  assert.deepStrictEqual(back.settings, { engine: 'google', aliases: { yt: 'brows youtube' } });
  assert.strictEqual(back.favorites.children[0].name, 'dev');
  assert.deepStrictEqual(back.extensions, [{ source: 'ublock', alias: 'ublock', enabled: true, pinned: false }]);
  assert.throws(() => config.parseConfig('{"a":1}'));
  assert.throws(() => config.parseConfig('pas du json'));
  assert.deepStrictEqual(config.parseConfig(JSON.stringify({ ...data, extensions: [{ source: '../evil' }] })).extensions, []);
  // Un fichier venu d'ailleurs : ce qui n'a pas la bonne forme est ignoré.
  const odd = config.parseConfig(JSON.stringify({
    format: 1,
    settings: { aliases: { a: 'go x', b: 3 }, permissions: { 'https://a.com': { camera: true }, 'https://b.com': { camera: 'oui' } }, volume: 7, mode: 'bleu', muteAll: 'non' },
    favorites: { type: 'folder', children: [{ type: 'link', url: 'javascript:alert(1)' }, { type: 'link', url: 'https://a.com', name: 5 }, { type: 'folder', name: 'd', children: [{}] }] },
  }));
  assert.deepStrictEqual(odd.settings, { aliases: { a: 'go x' }, volume: 1, permissions: { 'https://a.com': { camera: true } } });
  assert.deepStrictEqual(odd.favorites.children.map((n) => n.name), ['https://a.com', 'd']);
  assert.deepStrictEqual(odd.favorites.children[1].children, []);
});

test('reload hard et popback ne sont pas des recherches', () => {
  assert.ok(cmd.acceptsArgs('reload', ['hard']));
  assert.ok(!cmd.acceptsArgs('reload', ['depot']));
  assert.ok(!cmd.acceptsArgs('popback', ['x']));
  assert.ok(cmd.acceptsArgs('config', ['export']));
  assert.ok(!cmd.acceptsArgs('config', ['du', 'pc']));
});

test('castLabs : versions stables triées et choix de la mise à jour', () => {
  const cl = require('../commons/castlabs');
  const out = [
    'abc\trefs/tags/v44.9.3+wvcus',
    'abc\trefs/tags/v44.10.1+wvcus',
    'abc\trefs/tags/v45.0.0-alpha.3+wvcus',
    'abc\trefs/tags/v43.8.6+wvcus',
    'abc\trefs/tags/v45.1.0+wvcus',
    'abc\trefs/tags/v45.1.0+wvcus^{}',
  ].join('\n');
  const list = cl.castlabsVersions(out);
  assert.deepStrictEqual(list, ['43.8.6', '44.9.3', '44.10.1', '45.1.0']);
  assert.deepStrictEqual(cl.pickCastlabs(list, '44.9.3'), { sameMajor: '44.10.1', latest: '45.1.0' });
  assert.strictEqual(cl.castlabsSpec('44.10.1'), 'electron@https://github.com/castlabs/electron-releases#v44.10.1+wvcus');
});

test('applis de discussion : non-lus du titre, adresses, épinglage', () => {
  const M = require('../commons/messengers');
  assert.ok(M.isAccountPage('gmail', 'https://mail.google.com/mail/u/1/'));
  assert.ok(!M.isAccountPage('gmail', 'https://mail.google.com/mail/u/0/?view=cm'));
  assert.ok(!M.isAccountPage('gmail', 'https://accounts.google.com/u/1/'));
  assert.ok(!M.isAccountPage('discord', 'https://discord.com/u/1/'));
  assert.ok(M.isAppPage('gmail', 'https://mail.google.com/mail/u/1/#inbox'));
  assert.strictEqual(M.unreadFromTitle('(3) WhatsApp'), 3);
  assert.strictEqual(M.unreadFromTitle('(12) Discord | #général'), 12);
  assert.strictEqual(M.unreadFromTitle('• Discord | #général'), -1);
  assert.strictEqual(M.unreadFromTitle('WhatsApp'), 0);
  assert.ok(M.unreadRank(-1) > M.unreadRank(0) && M.unreadRank(-1) < M.unreadRank(1));
  assert.ok(M.isOwnUrl('whatsapp', 'https://web.whatsapp.com/'));
  assert.ok(M.isOwnUrl('discord', 'https://canary.discord.com/channels/1'));
  assert.ok(!M.isOwnUrl('discord', 'https://evil-discord.com/'));
  assert.ok(!M.isOwnUrl('messages', 'https://www.google.com/'));
  assert.ok(!M.isOwnUrl('messages', 'https://www.google.com/', 'https://messages.google.com/web/conversations'));
  assert.ok(M.isOwnUrl('messages', 'https://www.google.com/accounts/SetSID', 'https://accounts.google.com/CheckCookie'));
  assert.ok(M.isOwnUrl('messages', 'https://accounts.youtube.com/accounts/SetSID', 'https://www.google.fr/'));
  assert.ok(!M.isOwnUrl('messages', 'https://evil.com/', 'https://accounts.google.com/'));
  assert.ok(!M.isOwnUrl('messages', 'https://google.evil.com/', 'https://accounts.google.com/'));
  assert.ok(!M.isOwnUrl('discord', 'https://www.google.com/', 'https://accounts.google.com/'));
  assert.ok(M.isOwnUrl('gmail', 'https://www.google.com/accounts/SetSID', 'https://accounts.google.com/CheckCookie'));
  assert.ok(!M.isOwnUrl('gmail', 'https://www.google.com/', 'https://mail.google.com/mail/u/0/'));
  assert.ok(M.isOwnUrl('chat', 'https://accounts.google.com/', 'https://chat.google.com/'));
  assert.ok(!M.isOwnUrl('discord', 'https://www.google.com/', 'https://accounts.google.com/'));
  assert.equal(M.unreadFromTitle('Boîte de réception (5) - moi@gmail.com - Gmail'), 5);
  assert.equal(M.unreadFromTitle('Chat (2)'), 2);
  assert.equal(M.unreadFromTitle('Boîte de réception - moi@gmail.com - Gmail'), 0);
  assert.ok(M.isMessenger('messages'));
  assert.ok(!M.isMessenger('toString'));
  assert.deepStrictEqual(M.pinAt(['discord'], 'whatsapp', 0), ['whatsapp', 'discord']);
  assert.deepStrictEqual(M.pinAt(['whatsapp', 'discord'], 'whatsapp', 1), ['discord', 'whatsapp']);
  assert.deepStrictEqual(M.pinAt(['whatsapp'], 'discord'), ['whatsapp', 'discord']);
});

const keys = require('../commons/shortcuts');

test('raccourcis : touches tapées ou écrites, affichage', () => {
  assert.strictEqual(keys.normalize('ctrl+maj+o'), 'CmdOrCtrl+Shift+O');
  assert.strictEqual(keys.normalize('Shift+Ctrl+Tab'), 'CmdOrCtrl+Shift+Tab');
  assert.strictEqual(keys.normalize('alt+←'), 'Alt+Left');
  assert.strictEqual(keys.normalize('f9'), 'F9');
  assert.strictEqual(keys.normalize('Ctrl++'), 'CmdOrCtrl+Plus');
  assert.strictEqual(keys.normalize('o'), null);
  assert.strictEqual(keys.normalize('ctrl+truc'), null);
  assert.strictEqual(keys.display('CmdOrCtrl+Shift+Left'), 'Ctrl+Maj+←');
  assert.strictEqual(keys.display('CmdOrCtrl+`', 'Shift'), 'Ctrl+²');
});

test('raccourcis : ceux choisis remplacent ceux par défaut, sans doublon', () => {
  const ids = keys.SHORTCUTS.map((s) => s.id);
  assert.strictEqual(new Set(ids).size, ids.length);
  const all = keys.SHORTCUTS.flatMap((s) => s.keys.map(keys.normalize));
  assert.ok(all.every(Boolean));
  assert.strictEqual(new Set(all).size, all.length);
  const custom = { 'new-tab': ['CmdOrCtrl+Shift+O'], clear: [] };
  const eff = keys.effective(custom);
  assert.deepStrictEqual(eff['new-tab'], ['CmdOrCtrl+Shift+O']);
  assert.deepStrictEqual(eff.clear, []);
  assert.deepStrictEqual(eff.reload, ['F5', 'CmdOrCtrl+R']);
  assert.strictEqual(keys.conflict(custom, 'find', 'ctrl+maj+o').id, 'new-tab');
  assert.strictEqual(keys.conflict(custom, 'find', 'ctrl+t'), null);
  assert.strictEqual(keys.conflict({}, 'new-tab', 'ctrl+t'), null);
});

test('raccourcis : touche reçue', () => {
  const k = (key, mods = {}) => ({ type: 'keyDown', key, code: '', ...mods });
  assert.ok(keys.matches(k('Tab', { control: true }), 'Ctrl+Tab'));
  assert.ok(!keys.matches(k('Tab', { control: true, shift: true }), 'Ctrl+Tab'));
  assert.ok(keys.matches(k('Tab', { control: true, shift: true }), 'Ctrl+Shift+Tab'));
  assert.ok(keys.matches({ type: 'keyDown', key: '²', code: 'Backquote', control: true }, 'CmdOrCtrl+`'));
  assert.ok(keys.matches({ type: 'keyDown', key: '&', code: 'Digit1', alt: true }, 'Alt+1'));
  assert.ok(keys.matches(k('ArrowLeft', { alt: true }), 'Alt+Left'));
  assert.ok(!keys.matches({ ...k('Tab', { control: true }), type: 'keyUp' }, 'Ctrl+Tab'));
});

test('raccourcis : chacun dans une catégorie de « settings keys »', () => {
  const groups = keys.GROUPS.map((g) => g.id);
  assert.deepStrictEqual(keys.SHORTCUTS.filter((s) => !groups.includes(s.group)).map((s) => s.id), []);
  for (const g of groups) {
    assert.ok(cmd.SUBCOMMANDS.settings.includes(`keys-${g}`), g);
    assert.strictEqual(cmd.acceptsArgs('settings', [`keys-${g}`]), true);
  }
  assert.strictEqual(cmd.acceptsArgs('dl', ['del', '2']), true);
});

// Tout raccourci doit passer par commons/shortcuts.js pour apparaître dans « settings keys ».
test('raccourcis : aucun écrit en dur dans le code', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const bad = walk(path.join(__dirname, '../pc/main')).filter((f) => f.endsWith('.js') && /accelerator:\s*['"`]/.test(fs.readFileSync(f, 'utf8')));
  assert.deepStrictEqual(bad, []);
});

test('config : raccourcis importés seulement s\'ils sont valides', () => {
  const { parseConfig } = require('../commons/config');
  const r = parseConfig(JSON.stringify({ format: 1, settings: { shortcuts: { 'new-tab': ['CmdOrCtrl+Shift+O'], clear: [], find: ['n importe quoi'], x: 'y' } } }));
  assert.deepStrictEqual(r.settings.shortcuts, { 'new-tab': ['CmdOrCtrl+Shift+O'], clear: [] });
});

test('pwa : manifeste installable ou non', () => {
  const { parseManifest } = require('../commons/pwa');
  const m = { name: 'Notes', display: 'standalone', start_url: '/app/?src=pwa', icons: [{ src: 'i/48.png', sizes: '48x48' }, { src: 'i/512.png', sizes: '512x512' }, { src: 'i/logo.svg', sizes: 'any', type: 'image/svg+xml' }] };
  assert.deepStrictEqual(parseManifest(m, 'https://ex.com/manifest.json', 'https://ex.com/page'), { name: 'Notes', url: 'https://ex.com/app/?src=pwa', scope: 'https://ex.com/app/', icon: 'https://ex.com/i/512.png' });
  assert.strictEqual(parseManifest({ ...m, display: 'browser' }, 'https://ex.com/manifest.json', 'https://ex.com/'), null);
  assert.strictEqual(parseManifest({ ...m, icons: [] }, 'https://ex.com/manifest.json', 'https://ex.com/'), null);
  assert.strictEqual(parseManifest({ ...m, start_url: 'https://autre.com/' }, 'https://ex.com/manifest.json', 'https://ex.com/'), null);
  assert.strictEqual(parseManifest({ ...m, scope: '/' }, 'https://ex.com/manifest.json', 'https://ex.com/').scope, 'https://ex.com/');
});

test('imageType reconnaît les icônes par leurs octets, quel que soit le type annoncé', () => {
  const { imageType } = require('../commons/image-type');
  assert.strictEqual(imageType(Buffer.from([0, 0, 1, 0, 1, 0]), 'application/octet-stream'), 'image/x-icon');
  assert.strictEqual(imageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]), ''), 'image/png');
  assert.strictEqual(imageType(Buffer.from('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'text/plain'), 'image/svg+xml');
  assert.strictEqual(imageType(Buffer.from('RIFF\0\0\0\0WEBPVP8 '), ''), 'image/webp');
  assert.strictEqual(imageType(Buffer.from('<html>pas une image</html>'), 'text/html'), '');
  assert.strictEqual(imageType(Buffer.from('????'), 'image/avif'), 'image/avif');
});

test('vpn : fournisseur par nom ou identifiant, cartes réseau des tunnels', () => {
  const V = require('../commons/vpn');
  assert.equal(V.findProvider('hotspot').name, 'Hotspot Shield');
  assert.equal(V.findProvider('Hotspot Shield').id, 'hotspot');
  assert.equal(V.findProvider('proton').id, 'proton');
  assert.equal(V.findProvider('inconnu'), null);
  assert.equal(V.providerOfApp({ name: 'VPN Hotspot Shield: Fast Proxy' }).id, 'hotspot');
  assert.ok(V.looksLikeVpnInterface('tun0'));
  assert.ok(V.looksLikeVpnInterface('NordLynx'));
  assert.ok(!V.looksLikeVpnInterface('eth0'));
  assert.ok(!V.looksLikeVpnInterface('Wi-Fi'));
});

test('VPN : profil WireGuard', () => {
  const V = require('../commons/vpn');
  const conf = '[Interface]\nPrivateKey = abc=\nAddress = 10.2.0.2/32\nDNS = 10.2.0.1\n\n[Peer]\nPublicKey = def=\nAllowedIPs = 0.0.0.0/0\nEndpoint = 1.2.3.4:51820\n';
  assert.deepStrictEqual(V.parseWireguard(conf), { endpoint: '1.2.3.4:51820', address: '10.2.0.2/32', dns: '10.2.0.1' });
  assert.strictEqual(V.parseWireguard('[Interface]\nAddress = 1'), null);
  assert.match(V.wireguardFor(conf, 'io.x'), /\[Interface\]\nIncludedApplications = io\.x\nPrivateKey/);
  assert.doesNotMatch(V.wireguardFor(V.wireguardFor(conf, 'io.x'), null), /IncludedApplications/);
});

test('mise à jour : APK de la dernière Release', () => {
  const { newer, apkUpdate } = require('../commons/updates');
  assert.ok(newer('0.3.1', '0.3.0'));
  assert.ok(!newer('0.3.0', '0.3.0'));
  const release = { tag_name: 'v0.3.1', assets: [{ name: 'Zenith-Setup-0.3.1.exe', browser_download_url: 'x.exe' }, { name: 'Zenith-0.3.1.apk', browser_download_url: 'x.apk' }] };
  assert.deepStrictEqual(apkUpdate(release, '0.3.0'), { version: '0.3.1', url: 'x.apk' });
  assert.strictEqual(apkUpdate(release, '0.3.1'), null);
  assert.strictEqual(apkUpdate({ tag_name: 'v0.3.2', assets: [] }, '0.3.0'), null);
  const android = { tag_name: 'android-v0.3.5', assets: [{ name: 'Zenith-0.3.5.apk', browser_download_url: 'y.apk' }] };
  assert.deepStrictEqual(apkUpdate([release, android, { ...android, tag_name: 'android-v0.3.9', draft: true }], '0.3.0'), { version: '0.3.5', url: 'y.apk' });
});

test('page d\'erreur de chargement : code Chromium, codes d\'Android, erreurs silencieuses', () => {
  const N = require('../commons/net-errors');
  assert.strictEqual(N.errorName('net::ERR_NAME_NOT_RESOLVED'), 'ERR_NAME_NOT_RESOLVED');
  assert.strictEqual(N.errorName('ERR_CONNECTION_REFUSED'), 'ERR_CONNECTION_REFUSED');
  assert.strictEqual(N.errorName('', -2), 'ERR_NAME_NOT_RESOLVED');
  assert.strictEqual(N.errorName('bizarre', 99), 'ERR_FAILED');
  assert.ok(N.isSilent('ERR_ABORTED') && N.isSilent('ERR_BLOCKED_BY_CLIENT'));
  assert.ok(!N.isSilent('ERR_TIMED_OUT'));
  assert.strictEqual(N.describe('ERR_NAME_NOT_RESOLVED').title, 'Ce site est inaccessible');
  assert.strictEqual(N.describe('ERR_QUELCONQUE').code, 'ERR_QUELCONQUE');
  assert.strictEqual(N.hostOf('http://localhost:8080/x'), 'localhost:8080');
});
