'use strict';

const crypto = require('crypto');
const { WebContentsView, session } = require('electron');
const { t } = require('../../../commons/i18n');
const state = require('../state');
const hist = require('../history/history');
const ui = require('../window/ui');
const tabList = require('./tabs');
const lastSession = require('./last-session');
const chromeApis = require('../extensions/chrome-api');
const webStore = require('../extensions/web-store');
const navigation = require('./navigation');
const screens = require('../terminal/screens');
const output = require('../terminal/output');
const questions = require('../terminal/questions');
const tty = require('../page/tty');
const contextMenu = require('./context-menu');
const audio = require('../audio/audio');
const favicon = require('./favicon');
const mobile = require('../page/mobile');
const pwa = require('../pwa/pwa');
const netErrors = require('../../../commons/net-errors');

function ensureView(tab) {
  if (tab.view) return tab.view;
  const view = new WebContentsView({ webPreferences: { session: tabList.sesOf(tab), sandbox: true, contextIsolation: true } });
  view.setBackgroundColor('#ffffff');
  view.setVisible(false);
  state.win.contentView.addChildView(view);
  tab.view = view;
  wireWebContents(tab, view.webContents);
  // La bibliothèque des extensions croit chaque nouvel onglet actif et demande à l'afficher :
  // un onglet ouvert en arrière-plan (Ctrl+clic) ne doit pas passer devant.
  state.addingTab = true;
  try {
    tabList.apiOf(tab).addTab(view.webContents, state.win);
  } finally {
    state.addingTab = false;
  }
  const shown = tabList.activeTab();
  if (shown && shown.view && shown.private === tab.private) tabList.apiOf(tab).selectTab(shown.view.webContents);
  return view;
}

const tabOfContents = (wc) => state.allTabs().find((t) => t.view && t.view.webContents === wc);

// Boutons précédent / suivant de la souris dans une page : Chromium y remonterait l'historique
// de la page tout seul, sans passer par back (écrans de résultats, de l'IA…). Le script les
// intercepte dans un monde isolé et les signale par un message de console marqué.
const NAV_MARK = `__zenith_nav_${crypto.randomBytes(8).toString('hex')}:`;
const NAV_SCRIPT = `if (!window.__zenithNav) {
  window.__zenithNav = true;
  const stop = (e) => { if (e.button === 3 || e.button === 4) e.preventDefault(); };
  addEventListener('mousedown', stop, true);
  addEventListener('mouseup', (e) => {
    if (e.button !== 3 && e.button !== 4) return;
    e.preventDefault();
    console.debug('${NAV_MARK}' + (e.button === 3 ? -1 : 1) + ':' + Date.now());
  }, true);
}`;

// ERR_BLOCKED_BY_CLIENT : le bloqueur de pub a arrêté la page elle-même, souvent un lien d'affiliation
// (awin1.com…) qui redirige vers le vrai site. On propose de suivre ses redirections hors du bloqueur,
// dans une session vide jetée ensuite, puis d'ouvrir la page d'arrivée normalement.
const unblocked = new Set(); // adresses déjà débloquées : pas de deuxième question si l'arrivée est bloquée aussi

function offerUnblock(tab, url) {
  if (unblocked.has(url)) {
    output.print([{ t: t('impossible de charger {url} : bloqué par le bloqueur de pub', { url }), c: 'err' }]);
    return;
  }
  let host = url;
  try {
    host = new URL(url).hostname;
  } catch {
    // adresse illisible : affichée telle quelle
  }
  const lines = questions.confirm(t('{site} est bloqué par le bloqueur de pub (pistage ou lien d\'affiliation). Y aller quand même ?', { site: host }), async (say) => {
    unblocked.add(url);
    let dest = url;
    try {
      const res = await session.fromPartition('zenith-sans-bloqueur').fetch(url, { redirect: 'follow' });
      dest = res.url || url;
      if (res.body) res.body.cancel().catch(() => {});
    } catch {
      // site injoignable : la page d'erreur habituelle le dira
    }
    unblocked.add(dest);
    if (dest === url) {
      say(t('  ✗ cette page ne mène pas à un autre site : elle reste bloquée (« ext off n » coupe le bloqueur)'), 'dim');
      return;
    }
    if (!tab.view || tab.view.webContents.isDestroyed()) return;
    say(`  → ${dest}`, 'dim');
    navigation.navigate(tab, dest);
  });
  if (lines.length) {
    output.print(lines);
    output.focusTerminal(undefined, true);
  }
}

// Certificat refusé (autosigné, autorité inconnue, expiré…) : au lieu d'une page vide, un avertissement
// comme celui de Chrome. « Continuer vers le site » accepte ce certificat-là pour cet hôte seulement,
// jusqu'à la fermeture de Zenith ; la vérification reste normale partout ailleurs.
const allowedCerts = new Set();

function certKey(tab, url, cert) {
  try {
    return `${tab.private ? 'prive' : ''}|${new URL(url).host}|${cert.fingerprint}`;
  } catch {
    return null;
  }
}

const CERT_REASONS = {
  ERR_CERT_AUTHORITY_INVALID: 'son certificat de sécurité n\'est pas reconnu par cet ordinateur (autorité inconnue ou certificat autosigné).',
  ERR_CERT_COMMON_NAME_INVALID: 'son certificat de sécurité est fait pour un autre site.',
  ERR_CERT_DATE_INVALID: 'son certificat de sécurité a expiré ou n\'est pas encore valable (vérifie aussi l\'heure de cet ordinateur).',
  ERR_CERT_REVOKED: 'son certificat de sécurité a été révoqué.',
};

function showCertWarning(tab, url, desc) {
  const c = tab.certError;
  const code = String(desc).replace(/^net::/, '');
  tab.certError = null;
  let host = url;
  try {
    host = new URL(url).hostname;
  } catch {
    // adresse illisible : affichée telle quelle
  }
  tab.url = url;
  tab.title = host;
  screens.setScreen(tab, {
    kind: 'cert',
    url,
    host,
    error: `net::${code}`,
    reason: t(CERT_REASONS[code] || 'son certificat de sécurité n\'est pas valable.'),
    issuer: c.issuer,
    key: c.key,
  });
}

// Page qui ne charge pas (site introuvable, connexion refusée, hors ligne…) : au lieu d'une page vide,
// l'explication comme dans Chrome. L'adresse reste dans la barre ; reload (F5, Réessayer) la recharge.
function showNetError(tab, url, name) {
  const e = netErrors.describe(name);
  const host = netErrors.hostOf(url);
  tab.url = url;
  tab.title = host;
  screens.setScreen(tab, { kind: 'neterr', url, host, error: name, title: t(e.title), reason: t(e.reason, { host }), tips: e.tips.map((x) => t(x)) });
}

// « unsafe » ou « Continuer vers le site (dangereux) » sur l'avertissement.
function proceedCert(tab) {
  const s = tab.screen;
  if (!s || s.kind !== 'cert') throw new Error(t('aucun avertissement de certificat dans cet onglet'));
  if (s.key) allowedCerts.add(s.key);
  navigation.navigate(tab, s.url);
}

function wireWebContents(tab, wc) {
  // Ses événements se traitent dans la fenêtre où se trouve l'onglet à ce moment-là.
  state.bindEmitter(wc, () => state.windowOfTab(tab));
  wc.on('did-start-navigation', (details) => {
    if (!details.isMainFrame) return;
    mobile.applyMobile(tab);
  });
  wc.on('did-start-loading', () => {
    tab.loading = true;
    ui.sendState();
  });
  // « Couper tout » s'applique aussi aux onglets ouverts ensuite.
  if (state.settings.data.muteAll) {
    wc.setAudioMuted(true);
    tab.mutedByAll = true;
  }
  // Son : onglet qui en joue (haut-parleur), média en lecture ou en pause (player en bas).
  wc.on('audio-state-changed', (e) => {
    tab.audible = e && e.audible !== undefined ? e.audible : wc.isCurrentlyAudible();
    audio.audioChanged();
  });
  wc.on('media-started-playing', () => {
    tab.media = 'playing';
    tab.pausedByPlayer = false;
    audio.audioChanged();
  });
  wc.on('media-paused', () => {
    tab.media = 'paused';
    tab.pausedAt = Date.now();
    audio.audioChanged();
  });
  // Vidéo en plein écran : la page couvre toute la fenêtre, onglets et barre d'état cachés.
  wc.on('enter-html-full-screen', () => ui.setHtmlFullscreen(tab, true));
  wc.on('leave-html-full-screen', () => ui.setHtmlFullscreen(tab, false));
  wc.on('did-navigate', () => {
    tab.media = null;
    tab.pausedByPlayer = false;
    audio.audioChanged();
  });
  wc.on('did-frame-finish-load', () => audio.applyVolume(tab));
  wc.on('did-stop-loading', () => {
    tab.loading = false;
    pwa.detect(tab);
    favicon.faviconLoaded(tab);
    tab.blank = false;
    // Notre bouton seulement si le store n'a pas appelé webstorePrivate entre-temps (le sien marche alors).
    setTimeout(() => webStore.storeButton(tab), 2000);
    // Une seconde plus tard aussi : l'extension a fini de traiter « page chargée » entre-temps.
    chromeApis.highlightForExtensions(tab);
    setTimeout(() => chromeApis.highlightForExtensions(tab), 1000);
    ui.sendState();
    if (tab.tty && (!tab.screen || tab.screen.kind === 'tty')) tty.showTty(tab, true);
  });
  // Le texte s'affiche dès que la page est lue, sans attendre les images ou ce qui traîne.
  wc.on('dom-ready', () => {
    navigation.unblank(tab);
    if (tab.tty && (!tab.screen || tab.screen.kind === 'tty')) tty.showTty(tab, true);
  });
  wc.on('page-favicon-updated', (e, favicons) => favicon.setFavicon(tab, favicons || []));
  wc.on('page-title-updated', (e, title) => {
    tab.title = title;
    const last = state.history.data.entries[state.history.data.entries.length - 1];
    if (last && last.url === tab.url) {
      last.title = title;
      state.history.save();
    }
    ui.sendState();
  });
  wc.on('did-navigate', (e, url) => {
    // Une page a bien chargé (Electron ne le signale pas pour une page d'erreur) : la page d'erreur s'en va.
    if (tab.screen && tab.screen.kind === 'neterr') {
      tab.screen = null;
      ui.layout();
    }
    tab.shownPage = true;
    tab.pwa = null;
    favicon.faviconNavigated(tab);
    navigation.recordNavigation(tab, wc);
    tab.url = url;
    if (tab.numberedKind === 'links') tab.numbered = [];
    // En mode tty, l'ancien texte laisse place à « chargement… » (aussi après back et fwd).
    if (tab.tty && tab.screen && tab.screen.kind === 'tty') screens.setScreen(tab, tty.ttyLoading(url), []);
    hist.addHistory({ url, title: wc.getTitle() }, tab);
    webStore.storeHint(tab, url);
    lastSession.saveSession();
    ui.sendState();
  });
  wc.on('did-navigate-in-page', (e, url, isMainFrame) => {
    if (!isMainFrame) return;
    tab.url = url;
    webStore.storeHint(tab, url);
    webStore.storeButton(tab);
    ui.sendState();
    // Les sites d'une seule page changent leur contenu sans recharger : on relit le texte.
    if (tab.tty && tab.screen && tab.screen.kind === 'tty') setTimeout(() => tab.tty && tab.screen && tab.screen.kind === 'tty' && tty.showTty(tab, true), 600);
  });
  wc.on('console-message', (event, ...old) => {
    const message = event.message !== undefined ? event.message : old[1];
    if (message === `${webStore.STORE_SECRET}:install`) webStore.installFromStore(tab).catch(() => {});
  });
  wc.on('certificate-error', (event, url, error, cert, callback, isMainFrame) => {
    const key = certKey(tab, url, cert);
    if (key && allowedCerts.has(key)) {
      event.preventDefault();
      callback(true);
      return;
    }
    if (isMainFrame) tab.certError = { issuer: cert.issuerName, key };
  });
  wc.on('did-fail-load', (e, code, desc, url, isMainFrame) => {
    if (isMainFrame) navigation.unblank(tab);
    if (isMainFrame && code === -20) return offerUnblock(tab, url);
    // Codes -200 à -299 : erreurs de certificat.
    if (isMainFrame && code <= -200 && code > -300 && tab.certError) return showCertWarning(tab, url, desc);
    if (!isMainFrame) return;
    const name = netErrors.errorName(desc);
    // Sans description, c'est la page déjà affichée qui a cessé de charger (window.stop(), redirection
    // en JS, autre navigation…) : elle reste à l'écran, pas de page d'erreur par-dessus.
    if (desc && code !== -3 && !netErrors.isSilent(name)) return showNetError(tab, url, name);
    if (code !== -3) output.print([{ t: t('impossible de charger {url} : {desc}', { url, desc }), c: 'err' }]);
  });
  wc.on('focus', () => {
    chromeApis.highlightForExtensions(tab);
    const p = tabList.paneOf(tab);
    if (p >= 0 && p !== state.activePane) {
      state.activePane = p;
      tabList.apiOf(tab).selectTab(wc);
      ui.sendState();
    }
  });
  // Une page peut se fermer elle-même (window.close(), par exemple après une connexion) :
  // l'onglet disparaît avec elle.
  wc.once('destroyed', () => {
    if (state.win && !state.win.isDestroyed()) tabList.closeTab(tab);
  });
  // Ctrl+molette : Electron le signale sans zoomer lui-même.
  wc.on('zoom-changed', (e, dir) => {
    wc.setZoomLevel(wc.getZoomLevel() + (dir === 'in' ? 0.5 : -0.5));
    ui.sendState();
  });
  // Après une commande, le focus reste au terminal même si la page le prend (chargement lent,
  // nouvel onglet) ; il passe à la page seulement par un clic dedans, Échap ou un numéro de « clicks ».
  wc.on('focus', () => {
    if (state.lastCommandAt) output.focusTerminal();
  });
  wc.on('dom-ready', () => wc.executeJavaScriptInIsolatedWorld(1003, [{ code: NAV_SCRIPT }]).catch(() => {}));
  wc.on('console-message', (e) => {
    if (!e.message || !e.message.startsWith(NAV_MARK)) return;
    const p = tabList.paneOf(tab);
    if (p < 0) return;
    state.activePane = p;
    const [dir, at] = e.message.slice(NAV_MARK.length).split(':').map(Number);
    navigation.mouseNav(dir < 0 ? -1 : 1, at);
  });
  // Chromium donne le clavier à une page qui vient de s'ouvrir, même cachée (Ctrl+clic) :
  // il revient à l'onglet affiché, sinon Ctrl+Tab et les autres raccourcis ne répondaient plus.
  wc.on('focus', () => {
    if (tabList.paneOf(tab) < 0) setTimeout(() => tabList.paneOf(tab) < 0 && tabList.focusShown(), 0);
  });
  // Ctrl+Tab passe avant la page : un site qui garde la touche (éditeur, jeu…) bloquait le raccourci du menu.
  wc.on('before-input-event', (e, input) => {
    const dir = tabList.cycleKey(input);
    if (dir) {
      e.preventDefault();
      const p = tabList.paneOf(tab);
      if (p >= 0) state.activePane = p;
      return tabList.cycleTab(dir);
    }
    // Échap ferme aussi la recherche Ctrl+F quand le clavier est revenu dans la page.
    if (input.type === 'keyDown' && input.key === 'Escape' && state.findWin && state.findWin.tabId === tab.id) require('../search/find-in-page').closeFind(false);
    if (!output.isToggleKey(input)) return;
    e.preventDefault();
    output.toggleTerminal();
  });
  wc.on('input-event', (e, input) => {
    if (input.type !== 'mouseDown') return;
    state.lastCommandAt = 0;
    // Clic dans la page : la popup de la barre du bas se ferme, même si elle n'avait pas le focus.
    if (state.panel && !state.panel.win.isDestroyed()) state.panel.win.close();
  });
  wc.on('found-in-page', (e, r) => {
    if (!r.finalUpdate) return;
    if (state.findWin && state.findWin.tabId === tab.id && !state.findWin.win.isDestroyed()) state.findWin.win.webContents.send('panel:data', { ordinal: r.activeMatchOrdinal, matches: r.matches });
    else output.print([{ t: `  ${r.matches ? `${r.activeMatchOrdinal}/${r.matches}` : t('aucun résultat')}`, c: 'dim' }]);
  });
  wc.on('context-menu', (e, params) => contextMenu.showContextMenu(tab, params));
  wc.setWindowOpenHandler(({ url, disposition }) => state.inWindow(state.windowOfTab(tab), () => {
    // Les vraies popups (connexion OAuth, etc.) restent des fenêtres ; le reste devient un onglet.
    if (disposition === 'new-window') return { action: 'allow' };
    tabList.createTab({ url, background: disposition === 'background-tab', priv: tab.private, opener: tab });
    return { action: 'deny' };
  }));
}

Object.assign(module.exports, { proceedCert, ensureView, tabOfContents });
