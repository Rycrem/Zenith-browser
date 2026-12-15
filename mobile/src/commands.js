'use strict';

const C = require('../../commons/commands');
const fav = require('../../commons/favorites');
const search = require('../../commons/search');
const V = require('../../commons/vpn');
const { THEMES } = require('../../commons/themes');
const { t, setLang } = require('../../commons/i18n');
const { version } = require('../package.json');
const store = require('./store');
const { Tabs, fetchText } = require('./native');

// Les commandes du terminal mobile. Même syntaxe et mêmes textes d'aide que sur le PC (commons/) ;
// celles qui n'ont pas encore de version mobile le disent.
const MOBILE = ['brows', 'go', '<n>', 'back / fwd / reload', 'home', 'tab', 'close', 'split', 'fav', 'add', 'fav rm', 'hist', 'clean', 'find', 'engine', 'theme', 'mode', 'private', 'lang', 'vpn', 'update', 'settings', 'help'];

const ENGINE_KL = () => (store.data.settings.lang === 'en' ? 'us-en' : 'fr-fr');

function make(app) {
  const s = () => store.data.settings;

  function list(lines, items, fmt) {
    app.state.lastList = items.map((x) => x.url);
    items.forEach((x, i) => lines.push({ t: fmt(x, i + 1), c: '', open: x.url }));
  }

  async function brows(query, lines) {
    // Moteur autre que DuckDuckGo (Google…) : sa propre page de résultats, comme sur le PC.
    if (s().engine && s().engine !== 'ddg' && C.ENGINES[s().engine]) return app.open(C.ENGINES[s().engine].url(query));
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}&kl=${ENGINE_KL()}`;
    try {
      const results = search.parseDuckDuckGoHtml(await fetchText(url)).slice(0, 10);
      if (!results.length) throw new Error('vide');
      app.state.lastList = results.map((r) => r.url);
      results.forEach((r, i) => lines.push({ n: i + 1, title: r.title, sub: search.shortUrl(r.url), desc: r.desc, open: r.url }));
    } catch {
      // Pas de liste numérotée (hors ligne, page changée) : la page du moteur choisi.
      app.open((C.ENGINES[s().engine] || C.ENGINES.ddg).url(query));
    }
  }

  function setting(key, value) {
    s()[key] = value;
    store.save();
    app.applyTheme();
    app.render();
  }

  async function vpn(args, rest, lines) {
    const sub = (args[0] || '').toLowerCase();
    const profiles = store.data.vpnProfiles;
    const profile = () => profiles.find((x) => x.name === s().vpnProfile);
    if (sub === 'use' && profiles.some((x) => x.name.toLowerCase() === rest.replace(/^\s*use\s*/i, '').trim().toLowerCase())) {
      s().vpnProfile = profiles.find((x) => x.name.toLowerCase() === rest.replace(/^\s*use\s*/i, '').trim().toLowerCase()).name;
      store.save();
      lines.push({ t: t('  ✓ VPN intégré : profil {name}', { name: s().vpnProfile }), c: 'ok' });
      return;
    }
    // VPN intégré (profil WireGuard importé dans Paramètres › VPN) : prioritaire sur les applis.
    if ((sub === 'on' || sub === 'open') && profile()) {
      await app.vpnConnect();
      lines.push({ t: t('  ✓ VPN {name} connecté ({scope})', { name: s().vpnProfile, scope: s().vpnScope === 'all' ? t('tout le téléphone') : t('Zenith seulement') }), c: 'ok' });
      return;
    }
    if (sub === 'off') {
      await app.vpnDisconnect();
      lines.push({ t: t('  ✓ VPN intégré déconnecté'), c: 'ok' });
      return;
    }
    if (sub === 'use') {
      const name = rest.replace(/^\s*use\s*/i, '').trim();
      const apps = (await Tabs.vpnApps()).apps || [];
      const p = V.findProvider(name);
      const found = apps.find((a) => a.id === name) || apps.find((a) => (p ? V.providerOfApp(a) === p : a.name.toLowerCase().includes(name.toLowerCase())));
      s().vpn = p ? p.id : name;
      s().vpnApp = found ? found.id : null;
      store.save();
      lines.push({ t: t('  ✓ VPN : {name}', { name: found ? found.name : p ? p.name : name }), c: 'ok' });
      if (!found) lines.push({ t: t('  pas installé sur ce téléphone : « vpn on » ouvre le Play Store'), c: 'warn' });
      return;
    }
    if (sub === 'on' || sub === 'open') {
      const p = V.findProvider(s().vpn);
      if (!s().vpn) {
        lines.push({ t: t('  choisis d\'abord ton VPN : vpn use hotspot (ou proton, nord, surfshark…)'), c: 'warn' });
        return;
      }
      await Tabs.openApp({ id: s().vpnApp, search: p ? p.name : s().vpn });
      lines.push({ t: t('  ✓ {name} ouvert : connecte-toi depuis son appli', { name: p ? p.name : s().vpn }), c: 'ok' });
      return;
    }
    if (sub) throw new Error('vpn [use <profil | appli> | on | off]');
    if (profile()) lines.push({ t: t('  VPN intégré : {name} {state}', { name: s().vpnProfile, state: app.state.wgOn ? t('(connecté)') : t('(déconnecté)') }), c: app.state.wgOn ? 'ok' : 'dim' });
    const on = (await Tabs.vpnStatus()).on;
    const p = V.findProvider(s().vpn);
    lines.push({ t: t('  VPN choisi : {name}', { name: p ? p.name : s().vpn || t('aucun') }) });
    lines.push({ t: on ? t('  ● VPN actif') : t('  ○ aucun VPN détecté'), c: on ? 'ok' : 'dim' });
  }

  // Une ligne tapée : commande, numéro de la dernière liste, adresse ou recherche.
  async function exec(raw) {
    const lines = [];
    const input = raw.trim();
    if (!input) return lines;
    const words = C.tokenize(input);
    const name = (words[0] || '').toLowerCase();
    const args = words.slice(1);
    const rest = input.slice(words[0].length).trim();
    const tab = app.activeTab();
    try {
      if (/^\d+$/.test(input)) {
        const url = app.state.lastList[Number(input) - 1];
        if (!url) throw new Error(t('  pas d\'élément {n} dans la liste', { n: input }));
        app.open(url);
        return lines;
      }
      if (!C.COMMAND_NAMES.includes(name) || (args.length && !C.acceptsArgs(name, args))) {
        if (C.looksLikeUrl(input)) app.open(C.normalizeUrl(input));
        else await brows(input, lines);
        return lines;
      }
      switch (name) {
        case 'help':
          for (const [n, a, d] of C.COMMANDS.filter(([n]) => MOBILE.includes(n))) lines.push({ t: `${n} ${t(a)}`.trim(), c: 'acc' }, { t: `    ${t(d)}`, c: 'dim' });
          break;
        case 'brows':
          if (!rest) throw new Error('brows <recherche>');
          await brows(rest, lines);
          break;
        case 'go':
          if (!rest) throw new Error('go <url>');
          app.open(C.looksLikeUrl(rest) ? C.normalizeUrl(rest) : (C.ENGINES[s().engine] || C.ENGINES.ddg).url(rest));
          break;
        case 'reload':
          if (tab && tab.url) await app.reload(tab);
          break;
        case 'back':
        case 'fwd':
          if (tab && tab.url) await Tabs.go({ id: tab.id, action: name === 'back' ? 'back' : 'forward' });
          break;
        case 'home':
          app.goHome();
          break;
        case 'tab':
          if (args[0] === 'new') app.newTab(args[1] ? C.normalizeUrl(args[1]) : null);
          else if (args[0]) app.activate((app.state.tabs[Number(args[0]) - 1] || {}).id);
          else list(lines, app.state.tabs, (x, n) => `[${n}] ${x.title || x.url || t('accueil')}`);
          break;
        case 'close':
          app.closeTab(args[0] ? (app.state.tabs[Number(args[0]) - 1] || {}).id : tab.id);
          break;
        case 'split':
          if (args[0] === 'off' || args[0] === 'close') app.setSplit(false);
          else app.setSplit(true);
          break;
        case 'fav': {
          if (args[0] === 'rm') {
            const target = /^\d+$/.test(args[1] || '') ? fav.allLinks(store.data.favorites)[Number(args[1]) - 1] : fav.findByName(store.data.favorites, rest.replace(/^rm\s*/, ''));
            if (!target) throw new Error(t('  favori introuvable'));
            fav.removeFavorite(store.data.favorites, target.path);
            store.save();
            lines.push({ t: t('  ✓ supprimé : {path}', { path: target.path }), c: 'ok' });
            break;
          }
          const node = rest ? fav.getNode(store.data.favorites, rest) : store.data.favorites;
          if (!node || node.type !== 'folder') throw new Error(t('  dossier introuvable'));
          const links = fav.flatten(node, rest).filter((x) => x.type === 'link');
          if (!links.length) lines.push({ t: t('  aucun favori ; sur un site, tape « add dossier/nom »'), c: 'dim' });
          list(lines, links, (x, n) => `[${n}] ${x.path}`);
          break;
        }
        case 'add': {
          if (!tab || !tab.url) throw new Error(t('  ouvre d\'abord une page'));
          fav.addFavorite(store.data.favorites, rest || (tab.title || 'page').slice(0, 40), tab.url, tab.title);
          store.save();
          lines.push({ t: t('  ✓ ajouté aux favoris'), c: 'ok' });
          app.render();
          break;
        }
        case 'hist': {
          const q = rest.toLowerCase();
          const items = store.data.history.filter((h) => !q || h.url.toLowerCase().includes(q) || (h.title || '').toLowerCase().includes(q)).slice(0, 30);
          if (!items.length) lines.push({ t: t('  historique vide'), c: 'dim' });
          list(lines, items, (h, n) => `[${n}] ${h.title || h.url}`);
          break;
        }
        case 'clean':
          store.data.history = [];
          store.data.closed = [];
          store.save();
          await Tabs.clearData({ all: args[0] === 'all' });
          lines.push({ t: args[0] === 'all' ? t('  ✓ historique, cookies et cache vidés') : t('  ✓ historique vidé'), c: 'ok' });
          break;
        case 'find':
          app.openFind(rest);
          break;
        case 'engine':
          if (!C.ENGINES[args[0]]) throw new Error(`engine ${Object.keys(C.ENGINES).join(' | ')}`);
          setting('engine', args[0]);
          lines.push({ t: t('  ✓ moteur : {name}', { name: C.ENGINES[args[0]].label }), c: 'ok' });
          break;
        case 'theme':
          if (!THEMES[args[0]] && !/^#[0-9a-f]{6}$/i.test(args[0] || '')) throw new Error(t('thèmes : {themes} ou une couleur #rrggbb', { themes: Object.keys(THEMES).join(', ') }));
          setting('theme', args[0]);
          break;
        case 'mode':
          if (!['nuit', 'jour', 'systeme'].includes(args[0])) throw new Error('mode nuit | jour | systeme');
          setting('mode', args[0]);
          break;
        case 'lang':
        case 'langue':
          if (args[0] !== 'fr' && args[0] !== 'en') throw new Error('lang fr | en');
          setLang(args[0]);
          setting('lang', args[0]);
          lines.push({ t: t('  ✓ langue : français'), c: 'ok' });
          break;
        case 'private':
        case 'prive':
          app.newTab(null, { private: true });
          break;
        case 'vpn':
          await vpn(args, rest, lines);
          break;
        case 'update': {
          // Comme sur le PC : « update » vérifie, « update install » télécharge le nouvel APK et l'installe.
          const sub = (args[0] || '').toLowerCase();
          if (sub && sub !== 'install') throw new Error(t('  sur Android : update [install]'));
          const u = await app.findUpdate();
          if (!u) lines.push({ t: t('  ✓ Zenith est à jour ({version})', { version }), c: 'ok' });
          else if (sub === 'install') {
            app.installUpdate(u);
            lines.push({ t: t('  ↓ téléchargement de Zenith {version} ; Android propose ensuite de l\'installer', { version: u.version }), c: 'ok' });
          } else lines.push({ t: t('  ↑ Zenith {version} disponible → « update install »', { version: u.version }), c: 'warn' });
          break;
        }
        case 'settings':
        case 'reglages':
          app.openSettings(args[0]);
          break;
        default:
          lines.push({ t: t('  « {name} » n\'existe pas encore sur mobile', { name }), c: 'warn' });
      }
    } catch (err) {
      lines.push({ t: `  ${String(err.message || err).trim()}`, c: 'err' });
    }
    return lines;
  }

  return { exec };
}

module.exports = { make, MOBILE };
