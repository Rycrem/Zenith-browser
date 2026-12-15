'use strict';

// Page « Ce site est inaccessible » quand une page ne charge pas, comme celle de Chrome : le code
// Chromium (ERR_NAME_NOT_RESOLVED…), une phrase qui l'explique et des pistes. Partagé par le PC
// (did-fail-load d'Electron) et Android (onReceivedError de la WebView). Textes en français,
// traduits par t() à l'affichage ({host} : le site).
const { mark } = require('./i18n');

const TIP = {
  spell: mark('Vérifie que l\'adresse est bien écrite.'),
  net: mark('Vérifie ta connexion à Internet (Wi-Fi, câble ou données mobiles).'),
  proxy: mark('Vérifie le proxy, le pare-feu et le VPN.'),
  dns: mark('Vérifie les réglages DNS, ou coupe le VPN puis réessaie.'),
  later: mark('Le site est peut-être en panne : réessaie dans quelques instants.'),
  server: mark('Si c\'est ton propre serveur (localhost…), vérifie qu\'il est démarré et sur le bon port.'),
  cookies: mark('Efface les cookies de ce site puis réessaie.'),
  plane: mark('Coupe le mode Avion s\'il est activé.'),
  clock: mark('Vérifie la date et l\'heure de cet appareil.'),
};

const UNREACHABLE = mark('Ce site est inaccessible');
const BROKEN = mark('Cette page ne fonctionne pas');

const ERRORS = {
  ERR_NAME_NOT_RESOLVED: [UNREACHABLE, mark('Impossible de trouver l\'adresse IP du serveur de {host}.'), [TIP.spell, TIP.net, TIP.dns]],
  ERR_NAME_RESOLUTION_FAILED: [UNREACHABLE, mark('Impossible de trouver l\'adresse IP du serveur de {host}.'), [TIP.net, TIP.dns]],
  ERR_CONNECTION_REFUSED: [UNREACHABLE, mark('{host} n\'autorise pas la connexion.'), [TIP.server, TIP.later, TIP.proxy]],
  ERR_CONNECTION_TIMED_OUT: [UNREACHABLE, mark('{host} a mis trop de temps à répondre.'), [TIP.net, TIP.proxy, TIP.later]],
  ERR_TIMED_OUT: [UNREACHABLE, mark('{host} a mis trop de temps à répondre.'), [TIP.net, TIP.proxy, TIP.later]],
  ERR_CONNECTION_RESET: [UNREACHABLE, mark('La connexion a été réinitialisée.'), [TIP.net, TIP.proxy, TIP.later]],
  ERR_CONNECTION_CLOSED: [UNREACHABLE, mark('{host} a fermé la connexion de manière inattendue.'), [TIP.net, TIP.proxy, TIP.later]],
  ERR_CONNECTION_FAILED: [UNREACHABLE, mark('La connexion à {host} a échoué.'), [TIP.net, TIP.proxy, TIP.later]],
  ERR_ADDRESS_UNREACHABLE: [UNREACHABLE, mark('{host} est injoignable depuis ce réseau.'), [TIP.net, TIP.server, TIP.proxy]],
  ERR_NETWORK_CHANGED: [UNREACHABLE, mark('La connexion a été interrompue : le réseau a changé.'), [TIP.net]],
  ERR_INTERNET_DISCONNECTED: [mark('Aucune connexion à Internet'), mark('Cet appareil n\'est pas connecté à Internet.'), [TIP.net, TIP.plane, TIP.proxy]],
  ERR_PROXY_CONNECTION_FAILED: [UNREACHABLE, mark('Impossible de se connecter au serveur proxy.'), [TIP.proxy, TIP.net]],
  ERR_TUNNEL_CONNECTION_FAILED: [UNREACHABLE, mark('Le proxy n\'a pas pu joindre {host}.'), [TIP.proxy, TIP.spell, TIP.later]],
  ERR_EMPTY_RESPONSE: [BROKEN, mark('{host} n\'a envoyé aucune donnée.'), [TIP.later, TIP.server]],
  ERR_INVALID_RESPONSE: [BROKEN, mark('{host} a envoyé une réponse non valide.'), [TIP.later]],
  ERR_TOO_MANY_REDIRECTS: [BROKEN, mark('{host} vous a redirigé à de trop nombreuses reprises.'), [TIP.cookies, TIP.later]],
  ERR_SSL_PROTOCOL_ERROR: [mark('Ce site ne peut pas fournir de connexion sécurisée'), mark('{host} a envoyé une réponse non valide.'), [TIP.clock, TIP.proxy, TIP.later]],
  ERR_SSL_VERSION_OR_CIPHER_MISMATCH: [mark('Ce site ne peut pas fournir de connexion sécurisée'), mark('{host} utilise un protocole de sécurité non pris en charge.'), [TIP.later]],
  ERR_FILE_NOT_FOUND: [mark('Ce fichier est introuvable'), mark('Il a peut-être été déplacé, modifié ou supprimé.'), [TIP.spell]],
  ERR_ACCESS_DENIED: [mark('Accès au fichier refusé'), mark('Zenith n\'a pas le droit de lire ce fichier.'), [TIP.spell]],
  ERR_BLOCKED_BY_ADMINISTRATOR: [mark('Cette page a été bloquée'), mark('L\'administrateur de cet appareil a bloqué {host}.'), []],
  ERR_BLOCKED_BY_RESPONSE: [mark('Cette page a été bloquée'), mark('{host} refuse d\'être affiché ici.'), [TIP.later]],
};
const OTHER = [UNREACHABLE, mark('La page de {host} n\'a pas pu être chargée.'), [TIP.net, TIP.proxy, TIP.later]];

// Erreurs qui ne méritent pas la page : chargement arrêté (autre navigation, téléchargement),
// lien mailto: ou d'une appli, page coupée par le bloqueur de pub (qui a sa propre question).
const SILENT = new Set(['ERR_ABORTED', 'ERR_UNKNOWN_URL_SCHEME', 'ERR_DISALLOWED_URL_SCHEME', 'ERR_BLOCKED_BY_CLIENT']);

// Codes ERROR_* de la WebView d'Android, quand sa description ne donne pas le code Chromium.
const ANDROID = {
  '-2': 'ERR_NAME_NOT_RESOLVED',
  '-6': 'ERR_CONNECTION_REFUSED',
  '-7': 'ERR_CONNECTION_RESET',
  '-8': 'ERR_TIMED_OUT',
  '-9': 'ERR_TOO_MANY_REDIRECTS',
  '-10': 'ERR_UNKNOWN_URL_SCHEME',
  '-11': 'ERR_SSL_PROTOCOL_ERROR',
  '-14': 'ERR_FILE_NOT_FOUND',
};

// « net::ERR_NAME_NOT_RESOLVED », « ERR_… » ou un code d'Android → « ERR_NAME_NOT_RESOLVED ».
function errorName(desc, androidCode) {
  const m = /ERR_[A-Z0-9_]+/.exec(String(desc || ''));
  if (m) return m[0];
  return ANDROID[String(androidCode)] || 'ERR_FAILED';
}

const isSilent = (name) => SILENT.has(name);

// { code, title, reason, tips } en français, avec {host} encore à remplacer.
function describe(name) {
  const [title, reason, tips] = ERRORS[name] || OTHER;
  return { code: name, title, reason, tips };
}

const hostOf = (url) => {
  try {
    return new URL(url).host || url;
  } catch {
    return url;
  }
};

module.exports = { errorName, isSilent, describe, hostOf };
