'use strict';

const { SHORTCUTS } = require('./shortcuts');

// Découpe une ligne en mots, en respectant les guillemets.
function tokenize(line) {
  const out = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(line))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

// Remplace un alias en tête de ligne par sa commande ; les arguments suivent.
function expandAlias(line, aliases) {
  const trimmed = line.trim();
  const first = trimmed.split(/\s+/)[0];
  if (!first || !aliases || !Object.prototype.hasOwnProperty.call(aliases, first)) return trimmed;
  const rest = trimmed.slice(first.length).trim();
  return rest ? `${aliases[first]} ${rest}` : aliases[first];
}

const SCHEMES = /^(https?|file|about|chrome-extension|view-source):/i;

function looksLikeUrl(text) {
  const s = text.trim();
  if (!s || /\s/.test(s)) return false;
  if (SCHEMES.test(s)) return true;
  if (/^localhost(:\d+)?(\/.*)?$/i.test(s)) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(s)) return true;
  return /^[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(s);
}

// La recherche tapée, si l'adresse est une page de résultats d'un moteur connu (DuckDuckGo, Google, Bing, Qwant) :
// la barre de recherche montre alors la recherche, pas l'adresse.
function searchQuery(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./, '');
  const results = (/^(html\.)?duckduckgo\.com$/.test(host) && (u.pathname === '/' || u.pathname.startsWith('/html')))
    || (/^google\.[a-z.]+$/.test(host) && u.pathname === '/search')
    || (host === 'bing.com' && u.pathname === '/search')
    || (host === 'qwant.com' && u.pathname === '/');
  return (results && u.searchParams.get('q')) || null;
}

function normalizeUrl(text) {
  const s = text.trim();
  if (SCHEMES.test(s)) return s;
  if (/^(localhost|\d{1,3}(\.\d{1,3}){3})/i.test(s)) return `http://${s}`;
  return `https://${s}`;
}

const ENGINES = {
  ddg: { label: 'DuckDuckGo', url: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}` },
  google: { label: 'Google', url: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}` },
  bing: { label: 'Bing', url: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}` },
  qwant: { label: 'Qwant', url: (q) => `https://www.qwant.com/?q=${encodeURIComponent(q)}` },
};

// Liste des commandes, utilisée pour l'aide et l'autocomplétion.
const COMMANDS = [
  ['brows', '<recherche>', 'lancer une recherche (résultats numérotés)'],
  ['ia', '[question | use | key | logout | model]', 'réponse courte d\'une IA (Claude, Gemini, ChatGPT, Mistral…) ; « ia » seul pour la choisir'],
  ['go', '<url>', 'ouvrir une adresse'],
  ['<n>', '', 'ouvrir l\'élément numéro n de la liste affichée ; « nt » dans un nouvel onglet'],
  ['clicks', '', 'numéroter les liens, boutons et champs de la page ; un numéro clique ou place le curseur'],
  ['tty', '[on | off]', 'la page en texte simple, liens numérotés en bleu (clic ou numéro)'],
  ['back / fwd / reload', '', 'précédent, suivant, recharger'],
  ['unsafe', '', 'sur l\'avertissement « Votre connexion n\'est pas privée » : continuer vers le site quand même'],
  ['reload hard', '', 'recharger sans le cache (Ctrl+Maj+R)'],
  ['home', '', 'revenir à l\'accueil'],
  ['tab', '[n | new [url…]]', 'lister, changer ou ouvrir un ou plusieurs onglets'],
  ['tab save', '<nom>', 'créer l\'alias <nom> qui rouvre les onglets ouverts'],
  ['close', '[n]', 'fermer l\'onglet courant ou le numéro n'],
  ['popback', '', 'rouvrir les onglets de la dernière fois'],
  ['split', '[off [1|2]]', 'deux écrans côte à côte ; « focus » change d\'écran, « split off » ferme l\'autre'],
  ['fav', '[dossier]', 'favoris (popup au-dessus de la barre du bas)'],
  ['add', '[dossier/]nom', 'ajouter la page aux favoris (crée le dossier si besoin)'],
  ['fav rm', '<chemin | n>', 'supprimer un favori ou un dossier'],
  ['fav mv', '<chemin> <destination>', 'déplacer un favori'],
  ['fav rename', '<chemin> <nom>', 'renommer un favori'],
  ['fav import', '[chrome | edge | brave | firefox | fichier]', 'importer les favoris d\'un autre navigateur (ou d\'un export HTML)'],
  ['undo', '', 'annuler la dernière suppression de favori'],
  ['hist', '[texte]', 'historique, filtré si besoin'],
  ['clean', '[all]', 'vider l\'historique ; « all » vide aussi les cookies et le cache'],
  ['find', '[texte]', 'chercher dans la page ; « find » seul ouvre la barre de recherche (Ctrl+F)'],
  ['ext', '[add | on | off | pin | rm | alias | log | n]', 'gérer les extensions ; « ext pin n » l\'épingle dans la barre du bas, « ext log n » montre ses erreurs'],
  ['dl', '[n | cancel n | rm n | del n]', 'téléchargements ; n ouvre le fichier, cancel arrête, rm retire de la liste, del met le fichier à la corbeille'],
  ['alias', '[nom = commande]', 'créer un raccourci ; « unalias nom » le supprime'],
  ['engine', '[ddg | google | bing | qwant]', 'moteur de recherche'],
  ['theme', '[ambre | vert | cyan | rose | violet | #rrggbb]', 'couleur d\'accent'],
  ['private', '[on | off]', 'navigation privée (Ctrl+Maj+N) : onglets à part, rien n\'est retenu'],
  ['mode', '[nuit | jour | systeme]', 'mode nuit (par défaut) ou jour, ou suivre le thème du système'],
  ['gpu', '[on | off]', 'accélération matérielle (relance Zenith)'],
  ['preview', '[on | off | secondes]', 'aperçu d\'un onglet survolé : activer, désactiver, ou temps de survol (2 s par défaut)'],
  ['lasttab', '[quit | keep]', 'fermer le dernier onglet : quitter (par défaut) ou garder un onglet d\'accueil'],
  ['settings', '[page]', 'page des réglages ; aussi le bouton ⚙ en bas à droite'],
  ['keys', '[raccourci <touches | off | default> | reset]', 'changer les raccourcis clavier ; aussi dans « settings keys »'],
  ['lang', '[fr | en]', 'langue de l\'interface (français ou anglais)'],
  ['vpn', '[use <appli> | on | path <chemin>]', 'VPN : choisir son appli (Hotspot Shield, Proton VPN…), l\'ouvrir, voir s\'il est actif'],
  ['default', '', 'faire de Zenith le navigateur par défaut'],
  ['config', '<export | import> [fichier]', 'enregistrer ou charger tes réglages, favoris et extensions (pour un autre ordinateur)'],
  ['perm', '[reset [site]]', 'autorisations accordées aux sites (caméra, micro, position…)'],
  ['devtools', '[detach | close]', 'outils de développement : ouvrir, détacher dans une fenêtre, fermer'],
  ['whatsapp / messages / gmail / chat / discord', '[pin | unpin | reload | zoom +|-|% | close]', 'ouvrir ou fermer WhatsApp, Google Messages, Gmail, Google Chat ou Discord au-dessus de la barre du bas (aussi la flèche ⌃ et leurs icônes) ; pin l\'épingle dans la barre, zoom agrandit ou rétrécit l\'appli, close libère la mémoire'],
  ['term', '', 'cacher le terminal (Ctrl+² pour le rappeler)'],
  ['term', 'auto|delay', 'barre de commande rangée après une commande qui change de page (réglages › Terminal)'],
  ['fullscreen', '[on | off]', 'plein écran (F11)'],
  ['quit / exit', '', 'quitter le navigateur'],
  ['pwa', '[n | rm n]', 'applis installées depuis la barre d\'adresse (bouton à gauche de ☆) : n l\'ouvre dans sa fenêtre, rm n la désinstalle'],
  ['ps', '', 'processus de Zenith (onglets, extensions, applis…) avec leur mémoire et leur PID du Gestionnaire des tâches'],
  ['update', '[install | electron]', 'vérifier ou installer les mises à jour (appli et Electron)'],
  ['update -v', '[version]', 'versions publiées : choisir une version, lire ses notes et l\'installer'],
  ['update auto', '[on | off]', 'vérification automatique au lancement (Zenith et extensions)'],
  ['help', '', 'cette aide'],
];

const COMMAND_NAMES = [
  'brows', 'ia', 'go', 'clicks', 'back', 'unsafe', 'fwd', 'reload', 'home', 'tab', 'close', 'split', 'focus',
  'fav', 'add', 'undo', 'hist', 'clean', 'find', 'ext', 'dl', 'alias', 'unalias', 'engine',
  'theme', 'mode', 'gpu', 'lasttab', 'preview', 'keys', 'settings', 'private', 'prive', 'lang', 'vpn', 'tty', 'perm', 'update', 'devtools', 'term', 'whatsapp', 'messages', 'gmail', 'chat', 'discord', 'fullscreen', 'quit', 'exit', 'help', 'clear', 'popback', 'config', 'default', 'ps', 'pwa',
];

const SUBCOMMANDS = {
  term: ['auto', 'delay'],
  fav: ['rm', 'mv', 'rename', 'import'],
  ext: ['add', 'on', 'off', 'pin', 'rm', 'alias', 'log'],
  dl: ['cancel', 'rm', 'del'],
  tab: ['new', 'save'],
  split: ['off'],
  clean: ['all'],
  perm: ['reset'],
  ia: ['use', 'connect', 'key', 'logout', 'model'],
  update: ['install', 'electron', 'auto', '-v'],
  engine: Object.keys(ENGINES),
  theme: ['ambre', 'vert', 'cyan', 'rose', 'violet'],
  mode: ['nuit', 'jour', 'systeme'],
  private: ['on', 'off'],
  lang: ['fr', 'en'],
  vpn: ['use', 'on', 'path'],
  devtools: ['detach', 'close'],
  tty: ['on', 'off'],
  gpu: ['on', 'off'],
  lasttab: ['quit', 'keep'],
  preview: ['on', 'off'],
  keys: ['reset', ...SHORTCUTS.map((s) => s.id)],
  settings: ['general', 'term', 'ia', 'alias', 'ext', 'perm', 'update', 'vpn', 'keys', 'keys-terminal', 'keys-tabs', 'keys-nav', 'keys-window', 'keys-panels', 'keys-dev'],
  reload: ['hard'],
  pwa: ['rm'],
  config: ['export', 'import'],
  whatsapp: ['pin', 'unpin', 'reload', 'zoom', 'close'],
  messages: ['pin', 'unpin', 'reload', 'zoom', 'close'],
  gmail: ['pin', 'unpin', 'reload', 'zoom', 'close'],
  chat: ['pin', 'unpin', 'reload', 'zoom', 'close'],
  discord: ['pin', 'unpin', 'reload', 'zoom', 'close'],
};

// Commandes qui n'acceptent pas de texte libre : ce qu'elles acceptent après leur nom.
const ARG_SHAPES = {
  help: null, '?': null, clear: null, home: null, accueil: null, back: null, b: null, fwd: null, f: null,
  reload: /^hard$/i, r: /^hard$/i, n: null, next: null, p: null, prev: null, clicks: null, links: null, l: null, term: /^(auto|delay)$/i, quit: null, exit: null, q: null, fullscreen: /^(on|off)$/i, fs: /^(on|off)$/i, tty: /^(on|off)$/i, gpu: /^(on|off)$/i, lasttab: /^(quit|keep)$/i, preview: /^(on|off|\d+([.,]\d+)?)$/i,
  keys: new RegExp(`^(reset|${SHORTCUTS.map((s) => s.id).join('|')})$`, 'i'),
  undo: null, ps: null, pwa: /^(\d+|rm)$/i, focus: null, unsafe: null, settings: /^(general|term|ia|alias|ext|perm|update|vpn|keys(-(terminal|tabs|nav|window|panels|dev))?)$/i, reglages: /^(general|term|ia|alias|ext|perm|update|vpn|keys(-(terminal|tabs|nav|window|panels|dev))?)$/i, 'réglages': /^(general|term|ia|alias|ext|perm|update|vpn|keys(-(terminal|tabs|nav|window|panels|dev))?)$/i, popback: null, default: null, config: /^(export|import)$/i, lang: /^(fr|en)$/i, vpn: /^(use|on|open|path)$/i, langue: /^(fr|en)$/i, update: /^(install|electron|auto|-v|versions)$/i,
  whatsapp: /^(pin|unpin|reload|zoom|close)$/i, messages: /^(pin|unpin|reload|zoom|close)$/i, gmail: /^(pin|unpin|reload|zoom|close)$/i, chat: /^(pin|unpin|reload|zoom|close)$/i, discord: /^(pin|unpin|reload|zoom|close)$/i,
  tab: /^(\d+|new|save)$/i, tabs: /^(\d+|new|save)$/i, close: /^\d+$/, dl: /^(\d+|cancel|rm|del)$/i, split: /^(off|close)$/i,
  devtools: /^(detach|detacher|attach|rattacher|close|off)$/i, dev: /^(detach|detacher|attach|rattacher|close|off)$/i,
};

// Faux si « name args » ne peut pas être cette commande (à chercher plutôt).
function acceptsArgs(name, args) {
  if (!Object.prototype.hasOwnProperty.call(ARG_SHAPES, name)) return true;
  const shape = ARG_SHAPES[name];
  return !!shape && shape.test(args[0]);
}

// « a ; b » : plusieurs commandes à la suite (un « ; » collé dans une adresse n'en sépare pas).
function splitCommands(line) {
  return line.split(/\s+;\s*|\s*;\s+|^;|;$/).map((s) => s.trim()).filter(Boolean);
}

function commonPrefix(words) {
  if (!words.length) return '';
  let p = words[0];
  for (const w of words) while (!w.startsWith(p)) p = p.slice(0, -1);
  return p;
}

module.exports = {
  tokenize,
  expandAlias,
  looksLikeUrl,
  searchQuery,
  normalizeUrl,
  acceptsArgs,
  splitCommands,
  ENGINES,
  COMMANDS,
  COMMAND_NAMES,
  SUBCOMMANDS,
  commonPrefix,
};
