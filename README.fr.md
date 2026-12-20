# Zenith

[English](README.md) · **Français**

Un navigateur basé sur Chromium qui se pilote comme un terminal, sur PC (Electron : Windows, macOS, Linux) et Android (Capacitor). Les sites s'affichent normalement et restent cliquables à la souris ; une barre de commande flotte en bas de la page pour taper des commandes, des recherches ou des adresses.

![Écran d'accueil](docs/screenshots/home-fr.png)

### Sur PC

| | |
| --- | --- |
| ![Un site avec la barre de commande](docs/screenshots/site.png) | ![clicks](docs/screenshots/clicks.png) |
| Un site comme dans Chrome, la barre de commande posée par-dessus | `clicks` : liens, boutons et champs reçoivent un numéro ; le taper clique |
| ![tty](docs/screenshots/tty.png) | ![split](docs/screenshots/split.png) |
| `tty on` : la page en texte brut, liens numérotés en bleu | `split` : deux écrans côte à côte, chacun avec sa barre d'adresse |
| ![Favoris](docs/screenshots/fav.png) | ![IA](docs/screenshots/ai.png) |
| `fav` : popup des favoris au-dessus de la barre du bas, avec un filtre | `ia` : choisir l'IA qui répond à `ia <question>` |
| ![Paramètres](docs/screenshots/settings.png) | ![Aide](docs/screenshots/help.png) |
| `settings` (Ctrl+,) : une page par commande, avec une barre de recherche | `help` : toutes les commandes et raccourcis |

Captures en anglais, sauf l'écran d'accueil (`lang fr` passe l'appli en français).

### Sur Android

| | | |
| --- | --- | --- |
| ![Accueil Android](docs/screenshots/android-home.png) | ![Menu Android](docs/screenshots/android-menu.png) | ![Favoris Android](docs/screenshots/android-fav.png) |
| Écran d'accueil, barre de recherche sous la page | Le menu ⋮ | `fav` dans le terminal, qui monte du bas |

## Installer

Les installateurs sont sur la page [Releases](https://github.com/Rycrem/Zenith-browser/releases/latest) :

- Windows : `Zenith-Setup-x.y.z.exe`. L'installateur demande la langue de l'appli (français ou anglais) et, sur sa page Confidentialité, si l'appli peut chercher les mises à jour toute seule. L'installateur n'est pas signé : Windows SmartScreen affiche « Windows a protégé votre ordinateur » : cliquer sur « Informations complémentaires » › « Exécuter quand même ». Le Contrôle intelligent des applications de Windows 11, lui, bloque un installateur non signé sans proposer d'exception.
- macOS : `.dmg` (`arm64` pour les Mac Apple Silicon, `x64` pour les Mac Intel). L'appli n'est pas signée : au premier lancement, clic droit sur l'appli › Ouvrir.
- Linux : `.AppImage` (le rendre exécutable puis le lancer) ou `.deb`.
- Android : `Zenith-x.y.z.apk`, dans la dernière Release « Zenith Android » ([liste des Releases](https://github.com/Rycrem/Zenith-browser/releases)), à ouvrir sur le téléphone (autoriser l'installation d'applis depuis le navigateur ou le gestionnaire de fichiers quand Android le demande).

**Désinstaller :** sous Windows, Paramètres › Applications › Applications installées › Zenith › Désinstaller. Sous macOS, glisser Zenith des Applications vers la Corbeille. Sous Linux, supprimer le `.AppImage`, ou `sudo apt remove zenith` pour le `.deb`. Tes données restent dans le dossier indiqué dans « Données » tant que tu ne le supprimes pas.

## Langue

Zenith parle français et anglais. `lang` affiche la langue, `lang fr` ou `lang en` la change tout de suite. La première fois, l'appli prend la langue choisie dans l'installateur Windows, sinon celle du système (français si le système est en français, anglais sinon).

## Lancer depuis le code

```bash
npm install
npm start
```

Tests de la logique (favoris, alias, lecture des résultats, extensions) : `npm test`. `npm run ublock` télécharge uBlock Origin dans `vendor/` pour qu'il soit préinstallé au lancement. `npm run dist` le fait aussi, puis construit l'installateur du système courant dans `dist/`.

## Organisation du code

- `pc/` : l'appli Windows, macOS et Linux (Electron) : `pc/main` (processus principal), `pc/renderer` (interface), `pc/build` (installateur).
- `mobile/` : l'appli Android (Capacitor) : `mobile/src` (interface : pastille, terminal, menu ⋮, réglages), `mobile/android` (pages des onglets, certificat, VPN, raccourcis).
- `commons/` : le code commun aux deux : commandes et aide, traductions, favoris, lecture des résultats de recherche, thèmes, VPN, journal des versions.

Une nouveauté se fait sur le PC et sur le mobile en même temps ; ce qui peut être partagé va dans `commons/`. Chaque appli a sa version : `package.json` pour le PC, `mobile/package.json` pour l'APK, publiée dans sa propre Release `android-vX.Y.Z` ; on ne reconstruit et ne publie que celle qui a changé.

Lancer l'appli Android depuis le code (Node 24, Android Studio ou le SDK Android) :

```bash
cd mobile
npm install
npm run sync          # construit www/ et met à jour le projet Android
npx cap run android   # sur un téléphone branché ou un émulateur
```

`npm run preview` montre l'interface dans un navigateur (pages en `<iframe>`, sans les fonctions d'Android).

## Commandes

| Commande | Effet |
| --- | --- |
| `brows <recherche>` | recherche, résultats numérotés (DuckDuckGo par défaut) |
| `ia <question>` | réponse courte de l'IA choisie (Claude avec recherche web et sources numérotées) ; la ligne `>` sous la réponse continue la discussion |
| `ia`, `ia use <ia>`, `ia key <clé>`, `ia logout`, `ia model [id]` | choisir et connecter l'IA |
| `<n>` / `<n>t` | ouvre l'élément n de la liste affichée, `t` pour un nouvel onglet |
| `go <url>` | ouvre une adresse (taper directement une adresse marche aussi ; ce qui n'est pas une adresse lance une recherche, comme dans la barre d'adresse) |
| `clicks` | numérote les liens, boutons et champs de la page ; un numéro clique le lien ou le bouton, ou place le curseur dans le champ ; `3t` (ou `3 t`) ouvre le lien 3 dans un nouvel onglet |
| `tty [on\|off]` | affiche les pages en texte simple, comme un terminal : liens soulignés en bleu et numérotés, tape le numéro ou clique dessus (reste actif pendant la navigation) |
| `back`, `fwd`, `reload`, `reload hard`, `home` | navigation (`reload hard` recharge sans le cache ; `back` repasse par les résultats de recherche d'où venait la page) |
| `unsafe` | sur l'avertissement « Votre connexion n'est pas privée » (site dont le certificat n'est pas reconnu : entreprise, autosigné, expiré...), continuer vers le site quand même ; le certificat est accepté pour ce site jusqu'à la fermeture de Zenith (comme « Paramètres avancés » puis « Continuer vers le site (dangereux) ») |
| `tab`, `tab <n>`, `tab new [url…]`, `tab save <nom>`, `close [n]` | onglets (`tab new` avec plusieurs adresses ouvre un onglet pour chacune) |
| `popback` | rouvre les onglets de la dernière fois (ceux ouverts quand Zenith a été fermé) |
| `pwa [n \| rm n]` | applis installées avec le bouton à gauche de ☆ dans la barre d'adresse (sites qui le permettent) : chacune s'ouvre dans sa fenêtre, depuis un raccourci du Bureau / menu Démarrer ou `pwa n` ; `pwa rm n` la désinstalle |
| `ps` | liste les processus de Zenith (onglets, extensions, applis, réseau, affichage…) avec leur mémoire ; le PID est celui du Gestionnaire des tâches |
| `split`, `split off [1\|2]`, `focus` | deux écrans côte à côte (l'onglet affiché passe à droite, son voisin s'affiche à gauche ; `split <adresse ou recherche>` l'ouvre à droite dans un nouvel onglet), fermer un écran (l'autre par défaut, ou le ✕ en haut de l'écran), changer d'écran ; chaque écran a son terminal en dessous, et Ctrl+Maj+N ne passe en privé que l'écran actif |
| `fav [dossier]` | popup des favoris (ou de ce dossier) au-dessus de la barre du bas, avec le logo de chaque site |
| `add [dossier/]nom` | ajoute la page, crée les dossiers manquants |
| `<nom d'un favori>` | ouvre ce favori (son nom seul, ou son chemin `dossier/nom`) ; Tab complète les noms des favoris |
| `fav rm <chemin\|n>`, `fav mv <chemin> <dest>`, `fav rename <chemin> <nom>`, `undo` | gérer les favoris |
| `fav import [chrome\|edge\|brave\|vivaldi\|opera\|firefox\|fichier\|<fichier>]` | importe les favoris d'un autre navigateur de cet ordinateur, ou d'un export HTML (`fav import fichier` ouvre un sélecteur) ; ils arrivent dans un dossier au nom du navigateur, sans doublons |
| `hist [texte]` | historique, filtrable |
| `clean`, `clean all` | vide l'historique ; `all` vide aussi cookies et cache (avec confirmation) |
| `find [texte]` | chercher dans la page ; `find` seul (ou Ctrl+F) ouvre la barre de recherche en haut à droite : Entrée va au premier résultat puis au suivant, ↓ ↑, le compte (1/42), Échap ferme |
| `ext`, `ext add <lien store \| id \| dossier>`, `ext on/off/rm <n>`, `ext alias <n> <nom>`, `ext <n>`, `ext log <n>` | extensions (`ext log` montre les erreurs et avertissements d'une extension depuis le lancement, pour savoir pourquoi elle ne marche pas) |
| `dl [n]` | téléchargements (enregistrés directement dans Téléchargements) |
| `dl cancel n` / `dl rm n` | arrête le téléchargement n (fichier partiel supprimé) / le retire de la liste (le fichier reste) |
| `dl del n` | met le fichier du téléchargement n à la corbeille et le retire de la liste (aussi le bouton rouge 🗑 de la popup) |
| `alias nom = commande [; commande…]`, `unalias nom` | raccourcis perso, qui peuvent enchaîner des commandes |
| `engine ddg\|google\|bing\|qwant`, `theme ambre\|vert\|cyan\|rose\|violet\|#rrggbb`, `lang [fr\|en]` | réglages |
| `settings [page]` | page des réglages, avec un volet de pages à gauche : Général (mode nuit/jour, suivre le thème de Windows, couleur avec un sélecteur pour une couleur à soi, langue, moteur, accélération matérielle, navigateur par défaut, sauvegarde), puis une page par commande qui a des réglages : `keys` (rangés par catégorie, chacune avec sa page : `keys-tabs`, `keys-nav`…), `ia`, `alias`, `ext`, `perm`, `update` ; une barre de recherche en haut cherche dans toutes les pages ; Ctrl+, les ouvre, Ctrl+Pg.suiv / Ctrl+Pg.préc change de page ; aussi le bouton ⚙ tout à droite de la barre d'état. Hors de l'accueil, les réglages s'ouvrent dans un nouvel onglet |
| `vpn`, `vpn use <appli>`, `vpn on`, `vpn path <chemin>` | VPN : `vpn use hotspot` choisit Hotspot Shield (ou `proton`, `nord`, `surfshark`, `express`, `mullvad`, `windscribe`, `wireguard`), `vpn on` ouvre son appli pour s'y connecter, `vpn` dit si un VPN semble actif ; `vpn path` si l'appli n'est pas trouvée ; aussi dans `settings vpn` |
| `gpu [on\|off]` | active ou coupe l'accélération matérielle (Zenith propose de se relancer) |
| `keys [raccourci <touches\|off\|default>\|reset]` | changer les raccourcis clavier : `keys` les liste, `keys new-tab ctrl+maj+o` en change un, `off` le retire, `default` le remet, `keys reset` les remet tous ; aussi dans `settings keys`, où l'on clique le champ d'un raccourci puis appuie sur les touches |
| `preview [on\|off\|secondes]` | aperçu de l'onglet survolé (image de sa page, titre et adresse) : activé par défaut après 2 s de survol ; `off` le désactive, un nombre change le temps (ex. `preview 1.5`) ; aussi dans `settings` |
| `lasttab [quit\|keep]` | fermer le dernier onglet ferme la fenêtre, et Zenith si c'est la dernière (`quit`, par défaut), ou laisse un onglet d'accueil (`keep`) ; aussi dans `settings` |
| `config export [fichier]`, `config import [fichier]` | enregistre ou charge tes réglages, favoris et extensions dans un fichier, pour passer à un autre ordinateur (sans les clés des IA) |
| `default` | fait de Zenith le navigateur par défaut (sous Windows, l'inscrit puis ouvre la page des applications par défaut où le choisir) |
| `perm`, `perm reset [site]` | autorisations données aux sites |
| `update`, `update install`, `update -v [version]`, `update electron`, `update auto [on\|off]` | mises à jour (voir plus bas) |
| `whatsapp`, `messages`, `gmail`, `chat`, `discord` `[pin\|unpin\|reload\|zoom\|close]` | ouvrir ou fermer l'appli au-dessus de la barre du bas ; `pin`/`unpin` l'épingle ou la retire de la barre, `zoom +`, `zoom -`, `zoom 125` ou `zoom reset` change sa taille de texte, `close` libère sa mémoire (voir [WhatsApp, Messages, Discord](#whatsapp-messages-gmail-chat-discord)) |
| `term auto on\|off`, `term delay 3\|5\|10` | la barre de commande flotte par-dessus la page ; après une commande qui change de page, elle se range quand la page a fini de charger (ou au bout du délai), alors qu'une commande qui affiche un résultat la laisse ouverte. Sa flèche la range à la main, et la flèche d'une fine excroissance de la barre du bas la ressort (Réglages › Terminal) |
| `devtools [detach\|close]`, `term`, `fullscreen [on\|off]`, `quit` (ou `exit`, `q`), `help`, `clear` | divers (DevTools : à côté de la page, dans une fenêtre, ou fermées ; boutons aussi dans la barre d'état ; `quit` ferme le navigateur) |

Tout ce qui n'est ni une commande, ni un alias, ni une adresse lance une recherche ; une adresse (`exemple.fr`, `localhost:3000`) s'ouvre directement. Une commande suivie de mots qu'elle n'attend pas (« home depot », « close friends ») est aussi une recherche.

**Groupes d'onglets :** `tab save travail` crée l'alias `travail`, qui rouvre tous les onglets ouverts. À la main : `alias travail = tab new gmail.com github.com`, ou avec plusieurs commandes séparées par `;` (`alias matin = tab new meteo.fr ; split ; ia actus`).

Les questions oui/non répondent oui quand on appuie sur Entrée (`(O/n)`), sauf `clean all`, qui efface cookies et cache sans retour possible (`(o/N)`). Taper une autre commande vaut non.

Après une commande, le clavier reste dans le terminal, même quand une page se charge ; Échap ou un clic dans la page lui donne la main.

Chaque onglet a son propre terminal ; l'historique des commandes (↑ ↓) est commun à tous. La barre de commande, une pastille arrondie qui flotte en bas au milieu de la page, tient sur une ligne : la commande seule, et à sa droite une question quand elle attend une réponse. La réponse d'une commande s'affiche dans un volet aux bords ronds qui monte au-dessus du terminal, avec les commandes précédentes de l'onglet ; la croix en haut à droite, Échap ou un clic à côté le ferme. Caché (Ctrl+²), il ne se rouvre que par Ctrl+², Ctrl+K, Ctrl+D, un nouvel onglet ou une question qui attend une réponse (permission d'un site, clé de sécurité).

## Raccourcis

Tous les raccourcis ci-dessous (ceux par défaut) se changent dans `settings keys` ou avec `keys`. L'aide (`help`) montre ceux en vigueur.

Ctrl+K terminal · Ctrl+H historique · Ctrl+L vider le terminal · Ctrl+² (la touche sous Échap) cacher/montrer le terminal · F11 plein écran · Échap rendre la main à la page · Ctrl+T / Ctrl+W onglets · Ctrl+Tab / Ctrl+Maj+Tab onglet suivant / précédent (ceux de l'écran actif en split), Ctrl+1…9 · Alt+←/→ · F5 · Ctrl+Maj+R recharger sans le cache · Ctrl+Maj+T rouvrir l'onglet fermé · Ctrl+F barre de recherche (sur une page comme sur l'historique, les favoris, l'aide… ; Échap la ferme) · Ctrl+D favori · Ctrl+Maj+S split · F6 changer d'écran · F12 ou clic droit › Inspecter pour les DevTools · Ctrl+Maj+C sélectionner un élément de la page et le voir dans le HTML · Alt+1…9 popup d'extension · Ctrl+Maj+B popup des favoris · Ctrl+J popup des téléchargements · Ctrl+Maj+E popup des extensions · Ctrl+Alt+M mode mobile · Ctrl+Maj+N navigation privée · Ctrl+, réglages · Ctrl+Pg.suiv / Ctrl+Pg.préc page suivante / précédente des réglages (ailleurs, onglet suivant / précédent) · Ctrl+Entrée lancer la commande dans un nouvel onglet · Ctrl+C annuler la saisie · ↑/↓ historique des commandes · Tab autocomplétion (Tab encore : chaque proposition à son tour, surlignée de la couleur du thème, Maj+Tab en arrière) · → (ou Fin) accepte la prédiction en gris, tirée de l'historique des commandes, des alias, des favoris et des pages visitées · Ctrl+Entrée garde la commande et sa réponse dans le terminal du nouvel onglet. Une fenêtre glissée par un onglet et lâchée tout en haut de l'écran passe en plein écran ; tout en haut, un cadre translucide couvre l'écran pour l'annoncer, comme sous Windows. Les raccourcis marchent aussi quand le curseur est dans le terminal.

À la souris : l'adresse en haut à droite se modifie à la main (Entrée pour y aller, ou pour chercher ce qui n'est pas une adresse ; Échap pour annuler, ↑/↓ pour choisir une page de l'historique proposée en tapant) le bouton à sa gauche recharge la page (clic droit : recharger sans le cache), le cadenas juste après montre le certificat du site (rouge et ouvert pour un site en HTTP ou un certificat refusé ; « Ouvrir dans le système » l'ouvre dans le visualiseur de Windows, « Copier (PEM) » le copie), ☆ l'ajoute aux favoris sous son titre (★ quand elle y est déjà, un clic l'en retire) et le dernier bouton copie l'adresse, le + ouvre un onglet (clic droit : les onglets fermés récemment), le zoom s'affiche dans la barre d'état quand il n'est pas à 100 % (clic pour revenir à 100 %), et la barre au-dessus des DevTools les détache (⇱) ou les ferme (✕) ; dans leur onglet Network, un clic droit sur une requête la rejoue (« Rejouer la requête (Replay XHR) ») ou ouvre « Modifier et rejouer… » pour changer sa méthode, son adresse, ses en-têtes ou son corps avant de la renvoyer depuis la page. La barre entre les deux écrans du split se glisse pour changer leur largeur. Les onglets, résultats, favoris et pastilles d'extensions sont cliquables (Ctrl+clic pour un nouvel onglet). Les favoris du premier niveau sont à gauche de la barre d'état, avec le logo de leur site : un clic ouvre le favori (Ctrl+clic ou clic molette : nouvel onglet), un glisser les range (avant, après ou dans un dossier), un dossier (avec sa flèche ▴) ouvre sa liste au-dessus de la barre au clic ou quand la souris reste dessus, et ses sous-dossiers s'ouvrent de même dans une liste collée sur le côté, et » ceux qui ne tiennent pas, avec « Gérer les favoris… » en bas ; la loupe, tout à gauche, cherche dans tous les favoris. Ctrl+Maj+B ou `fav` ouvre tous tes favoris en popup avec un filtre (tape, ↑/↓, Entrée), où un glisser-déposer les range (avant, après ou dans un dossier) et un clic droit ouvre le favori dans un nouvel onglet, copie le lien, modifie le favori (nom et adresse) ou le supprime ; les dossiers ouverts se referment à la fermeture de la popup, et le bouton de téléchargement (à droite des pastilles d'extensions) ouvre la popup des téléchargements (sa flèche plonge quand un téléchargement commence, et un liseré vert fait le tour du bouton à mesure que le dernier avance), avec une roue de progression, le poids, la vitesse et le temps restant de chacun ; Un lien qui ouvre un nouvel onglet juste pour un téléchargement ferme cet onglet vide et revient à la page d'où il vient. ✕ annule un téléchargement en cours (le fichier partiel est supprimé) ou retire de la liste un téléchargement fini (le fichier reste) ; le bouton rouge corbeille, juste avant, met le fichier d'un téléchargement fini à la corbeille et le retire de la liste. Un téléchargement fini se glisse hors de la popup (ou de l'écran `dl`) vers le bureau, un dossier ou le champ d'envoi d'un site : le fichier y est copié. Un onglet qui joue du son affiche un haut-parleur : un clic coupe son son. Pendant qu'une musique ou une vidéo joue, un player apparaît : lecture/pause, un curseur pour le volume de tout le navigateur, son pourcentage (un clic coupe ou remet le son), et ▴ ouvre une popup pour contrôler chaque onglet (lecture/pause, muet, volume). Une vidéo en plein écran prend toute la fenêtre, sans les onglets ni la barre d'état. Un second clic sur la pastille d'une extension ferme sa popup, et une extension sans popup reçoit le clic elle-même. Le bouton puzzle ouvre la popup des extensions : ☆/★ épingle une extension dans la barre d'état (`ext pin n` fait pareil). Le bouton ⚙, à droite de la barre d'état, ouvre la page des réglages, où l'on passe du mode nuit (par défaut) au mode jour (`mode nuit|jour`), ou suivre le thème clair/sombre de Windows (`mode systeme`, désactivé par défaut) ; les sites qui suivent le thème du système le suivent aussi. Les onglets sont dans la barre de titre sombre, à côté des boutons de la fenêtre, avec l'icône de leur site ; celui affiché est une pastille grise arrondie. Ils ont tous la même largeur ; quand il y en a trop, ils rétrécissent ensemble en remplissant toute la barre (celui affiché garde sa taille normale) ; trop étroit pour son titre, un onglet n'affiche que l'icône de son site et × ; au plus petit, la barre défile. Un lien ouvert en Ctrl+clic (ou clic molette, ou « Ouvrir le lien dans un nouvel onglet ») s'ouvre juste à côté de l'onglet d'où il vient, dans l'ordre des clics. Clic molette sur un onglet pour le fermer, glisser-déposer pour changer leur ordre (l'onglet ne bouge que de gauche à droite ; ses voisins s'écartent pour ouvrir la place où il sera posé, et un contour glisse vers les bords de cette place). Les flèches ‹ ›, dans un petit cadre au bout de la barre à côté de l'adresse, reviennent à la page précédente ou suivante de l'onglet affiché, comme `back` et `fwd` (les boutons précédent / suivant de la souris font pareil, y compris pour revenir à un écran de résultats ou de l'IA), et la molette fait défiler les onglets quand ils débordent. En split, chaque écran a ses propres onglets : la barre d'onglets se divise comme le terminal, avec un + et des flèches de chaque côté ; un onglet glissé dans la barre de l'autre écran y passe, et fermer ou déplacer le dernier onglet d'un écran termine le split ; la barre d'adresse se divise aussi : chaque écran a la sienne, avec ses boutons, juste au-dessus de son terminal (elle agit sur son écran). Un onglet tiré vers le bas part dans sa propre fenêtre, qui suit la souris (seul dans sa fenêtre, c'est elle qui bouge, dans tous les sens, et une fenêtre en plein écran reprend sa taille normale ; sous Windows, le seul onglet d'une fenêtre la déplace exactement comme sa barre de titre, avec l'aimantation sur les bords de l'écran) ; au-dessus de la barre d'onglets d'une autre fenêtre, celle-ci s'entoure de la couleur d'accent et marque sa place, la fenêtre glissée s'efface à moitié, et lâché là il y entre à cette place (une fenêtre en plein écran y reste), et une fenêtre sans onglet se ferme. Chaque fenêtre a ses onglets, son split et son terminal. L'adresse a une largeur fixe et n'affiche que le site ; un clic montre l'adresse complète. Un clic n'importe où dans le terminal place le curseur dans la ligne de commande. Dans le terminal, le clic droit copie le texte sélectionné, ou colle le presse-papier dans la ligne de commande s'il n'y a pas de sélection. Sur une vidéo, le clic droit propose « Image dans l'image » (même sous le calque de YouTube), puis « Quitter l'image dans l'image ».

Mode mobile (Ctrl+Alt+M) : une popup en haut à gauche propose plusieurs téléphones (iPhone, Pixel, Galaxy, iPad Mini) ou une résolution à la main, qu'on peut enregistrer sous un nom (✕ la supprime). Les pages se rechargent en se croyant sur ce mobile (taille d'écran, densité, écran tactile, user agent) et s'affichent à sa taille, au milieu de l'écran ; « ordinateur » revient à l'affichage normal.

## Extensions

Sur le Chrome Web Store, le bouton « Ajouter à Chrome » marche comme dans Brave : Zenith donne au store l'API d'installation que Chrome lui réserve, demande confirmation (avec les permissions de l'extension), puis l'installe ; « Supprimer de Chrome » la désinstalle. Si le store ne se sert pas de cette API, un bouton « Ajouter à Zenith » apparaît en bas à droite de la page. `ext add` tapé sur la page fait pareil. `ext add` accepte aussi un lien du Chrome Web Store, un identifiant d'extension ou un dossier d'extension décompressée. Chaque extension épinglée a une pastille avec son logo dans la barre d'état, qui suit l'extension comme dans Chrome (logo qui change, nombre de pubs bloquées…) ; un clic ou Alt+n (n : son numéro dans `ext`) ouvre sa popup. Electron ne gère qu'une partie des API d'extensions Chrome ; la bibliothèque [electron-chrome-extensions](https://github.com/samuelmaddock/electron-browser-shell/tree/master/packages/electron-chrome-extensions) ajoute les onglets, fenêtres, notifications, cookies et permissions (une extension peut par exemple ouvrir un onglet). Zenith y ajoute ce qui manque le plus souvent : `chrome.storage.sync` (gardé sur l'ordinateur), la capture de l'onglet, l'historique, les favoris (en lecture), la liste des extensions, la recherche, la connexion OAuth (`identity.launchWebAuthFlow`), le panneau latéral (ouvert dans une fenêtre étroite) et les téléchargements ; les API sans équivalent (groupes d'onglets, sessions, polices…) répondent vide au lieu de faire planter l'extension. Les bloqueurs de pub et scripts de contenu fonctionnent bien ; certaines extensions plus poussées peuvent encore ne pas marcher (`ext log <n>` dit pourquoi).


**Bloqueur de pub :** [uBlock Origin](https://github.com/gorhill/uBlock) est préinstallé (pastille 1 dans la barre d'état, Alt+1 pour sa popup). L'installateur embarque la dernière version publiée au moment de sa construction ; `ext add ublock` la remplace par la toute dernière. Si on le supprime avec `ext rm`, il n'est pas réinstallé. uBlock Origin Lite, la version du Chrome Web Store, bloque avec `declarativeNetRequest`, qu'Electron ne gère pas : elle ne bloque rien ici, et `ext` le signale.


## IA

`ia <question>` affiche une réponse de quelques phrases écrite par l'IA choisie. `ia` tout seul affiche la liste des IA : tape un numéro pour en choisir une. Si elle n'a pas encore de clé, la page où la créer s'ouvre ; copie la clé puis tape `ia key <clé>`.

| IA | Modèle par défaut | Prix |
| --- | --- | --- |
| Claude (Anthropic) | `claude-opus-5-5`, avec recherche web et sources numérotées | payant à l'usage |
| Gemini (Google AI Studio) | `gemini-3.8-flash` | gratuit, avec une limite par jour |
| ChatGPT (OpenAI) | `gpt-5-mini` | payant à l'usage |
| Mistral AI | `mistral-small-latest` | gratuit (offre Experiment) |
| Groq | `openai/gpt-oss-120b` | gratuit, avec une limite par jour |
| OpenRouter | `openrouter/free` (choisit un modèle gratuit) | gratuit, avec une limite par jour |
| Ollama | `llama3.2`, sur ton ordinateur | gratuit, sans clé ([ollama.com](https://ollama.com), puis `ollama pull llama3.2`) |

- `ia connect <ia> <clé>` choisit l'IA et enregistre sa clé en une fois.
- `ia model <id>` change le modèle de l'IA actuelle (`ia model default` revient au modèle par défaut). Quand une IA retire un modèle, Zenith passe tout seul à son modèle actuel (celui que conseille l'IA, sinon la version la plus récente de la même famille) et s'en souvient.
- `ia logout [ia]` supprime la clé enregistrée, par exemple avant de prêter l'ordinateur.

Chaque clé reste sur cet ordinateur, chiffrée par le système quand c'est possible, et n'apparaît ni à l'écran ni dans l'historique des commandes. Personne d'autre qui installe l'appli n'utilise ta clé. Les variables `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `MISTRAL_API_KEY`, `GROQ_API_KEY` et `OPENROUTER_API_KEY` marchent aussi. Seul Claude fait des recherches web ; les autres répondent avec ce qu'ils savent.

## WhatsApp, Messages, Gmail, Chat, Discord

La flèche ⌃ de la barre du bas ouvre le tiroir des applis : WhatsApp, Google Messages, Gmail, Google Chat et Discord, avec leurs messages non lus. Un clic ouvre l'appli au-dessus de la barre, par-dessus la page, en 16:9 (ses bords se tirent pour changer sa taille, gardée pour cette appli jusqu'au redémarrage de Zenith ; ⛶ la passe en plein écran le temps qu'elle reste ouverte ; − et + de sa barre, Ctrl+molette ou Ctrl + / - / 0 changent son zoom, gardé pour cette appli) ; la même icône, ✕, la commande ou un clic ailleurs dans la fenêtre la referme. Dans le tiroir, glisser une appli sur une autre change leur ordre. Clic droit sur une appli, « Épingler à la barre », ou glisser-la du tiroir jusqu'à la barre : son icône reste à côté de la flèche, avec sa pastille de non-lus (un point rouge sur la flèche signale du nouveau dans une appli ; les applis n'affichent pas de notifications à l'écran). Clic droit sur une icône épinglée pour la désépingler, la recharger ou la fermer.

Ce sont les vrais sites (web.whatsapp.com, messages.google.com, mail.google.com, chat.google.com, discord.com) : on s'y connecte une fois (QR code à scanner depuis le téléphone pour WhatsApp et Messages, qui demande un téléphone Android), chacun dans sa propre session, à part des onglets, sauf Gmail, qui partage celle des onglets : on y retrouve les comptes Google connectés sur le site, et un compte ajouté dans l'appli (« Ajouter un autre compte ») s'y affiche une fois la connexion finie. Une appli ouverte une fois se charge en fond aux lancements suivants pour les notifications et les pastilles ; « Fermer l'appli » (ou `whatsapp close`) l'arrête sans la déconnecter. Les liens vers d'autres sites s'ouvrent dans un onglet.

## Vidéos protégées (Netflix, Disney+…)

Zenith est construit sur l'[Electron de castLabs](https://github.com/castlabs/electron-releases), qui ajoute Widevine, le module de Google qui déchiffre les vidéos protégées. Au premier lancement, Widevine se télécharge (quelques secondes) ; ensuite Netflix, Disney+, Prime Video et les autres se lisent comme dans Chrome. Netflix exige en plus que l'appli soit signée par castLabs (signature VMP) : c'est fait à la construction de l'installateur Windows et macOS, pas quand l'appli tourne depuis le code (erreur M7701-1003). Sous Linux, la qualité est limitée par les services (souvent 720p).

## Mises à jour

Une vérification se fait à chaque lancement (`update auto off` la coupe) ; `update` la lance à la demande. Au même moment, les extensions installées depuis le Chrome Web Store et uBlock Origin sont mises à jour toutes seules quand une nouvelle version existe (le terminal l'affiche). Les extensions ajoutées depuis un dossier ne sont pas touchées.

**Appli installée** (depuis un installateur des Releases) :

- `update` compare la version installée avec la dernière Release GitHub et signale quand un nouvel installateur est publié, avec un récapitulatif de ce qu'apporte chaque version depuis la tienne.
- `update -v` liste les versions publiées ; tape un numéro pour lire les notes de cette version dans le terminal, puis l'installer si tu veux (même une plus ancienne). `update -v 0.1.12` va directement à cette version.
- `update install` télécharge le nouvel installateur, l'applique et relance l'appli. Sur macOS (appli non signée, la mise à jour automatique y est impossible), il ouvre la page de la Release pour télécharger le `.dmg`.
- Quand le démarrage trouve une mise à jour, une flèche verte s'affiche à gauche de la barre de commande : un clic fait `update install`. Sur Android, Zenith vérifie aussi la dernière Release au démarrage, ou quand on touche « vérifier » dans Paramètres › À propos, et propose d'installer le nouvel APK.
- Electron et Chromium sont livrés avec l'installateur : chaque nouvelle Release les met à jour.

**Lancée depuis le code** (`npm start`) :

- `update` vérifie la version d'Electron (et donc de Chromium), d'après les versions publiées par castLabs, et les nouveaux commits du dépôt.
- `update install` récupère le code (`git pull`), puis met à jour les dépendances sans changer de version majeure d'Electron : ce sont les correctifs de sécurité, sans risque de casse.
- `update electron` passe à la toute dernière version majeure d'Electron de castLabs, à tester.

L'appli se ferme, la mise à jour se fait avec le `node` du système (sous Windows, Electron ne peut pas être remplacé pendant qu'il tourne), puis elle se relance et affiche le compte rendu dans le terminal.

## Sécurité

- Chaque site tourne dans le bac à sable de Chromium, sans accès à Node ni à l'ordinateur.
- Caméra, micro, position, notifications, presse-papier, partage d'écran, ouverture d'applications externes : chaque demande d'un site pose la question dans le terminal (Entrée ou `o` oui, `t` toujours, `j` jamais, `n` non). `perm` liste les choix enregistrés.
- La version de Chromium est celle d'Electron : faire `update install` quand l'appli le signale pour recevoir les correctifs de sécurité.
- Connexion Google : Google refuse les navigateurs basés sur Electron (« Ce navigateur ou cette application ne sont peut-être pas sécurisés »). Sur `accounts.google.com` uniquement, Zenith se présente donc comme Firefox ; pendant cette connexion, uBlock Origin est en pause (Electron ne laisse pas les deux filtrer les requêtes en même temps). Google peut bloquer cette parade à tout moment.
- Clés de sécurité (YubiKey et autres clés FIDO2) : la connexion passe par la fenêtre du système (Windows Hello sous Windows). Si la clé garde plusieurs comptes pour le site, le terminal demande lequel utiliser.
- Pas de protection anti-hameçonnage (navigation sécurisée de Google) comme dans Chrome.

## Données

Favoris, historique et réglages sont des fichiers JSON dans le dossier de données d'Electron (`~/.config/Zenith` sous Linux, `%APPDATA%\Zenith` sous Windows, `~/Library/Application Support/Zenith` sous macOS).

Le même dossier contient `zenith.log`, le journal : chaque lancement, le chargement de chaque extension et les plantages. Si Zenith plante pendant son démarrage, le lancement suivant désactive l'extension en cause (ou toutes, si on ne sait pas laquelle) et le dit dans le terminal ; `ext on <n>` les réactive.

Lancée depuis le code, l'appli utilise un dossier à part, `Zenith-dev` (copié depuis `Zenith` la première fois) : l'appli installée chiffre ses cookies avec une clé que la version de développement ne peut pas relire.

## Confidentialité

Zenith ne collecte aucune donnée sur toi et n'a pas de télémétrie. En dehors des sites que tu ouvres, il ne se connecte tout seul qu'à :

- GitHub (`github.com`, `api.github.com`), à chaque lancement, pour chercher une nouvelle version de Zenith et de uBlock Origin ;
- le service de mise à jour du Chrome Web Store (`clients2.google.com`), à chaque lancement, pour les extensions installées depuis le store ;
- les serveurs de composants de Google (`update.googleapis.com`, `dl.google.com`), pour télécharger Widevine et ses mises à jour (vidéos protégées) ;
- les sites de tes favoris (`/favicon.ico`), une seule fois par site, pour afficher leur logo dans les favoris quand tu ne les as pas encore visités.

Ces vérifications se coupent dans l'installateur Windows (case de la page Confidentialité, affichée pendant l'installation) ou à tout moment avec `update auto off` ; `update` marche toujours à la demande.

Le reste ne se fait que quand tu le demandes, vers un service que tu as choisi et selon sa propre politique de confidentialité : le moteur de recherche (`engine`), l'IA choisie (`ia <question>`, avec ta question), les serveurs des listes de filtres de [uBlock Origin](https://github.com/gorhill/uBlock/wiki/Privacy-policy), et les extensions que tu installes.

## Licence

Emeric Krikor Keskin ([Rycrem](https://github.com/Rycrem)).

GPL-3.0 ou ultérieure (voir [LICENSE](LICENSE)), à cause de la bibliothèque electron-chrome-extensions, distribuée sous GPL-3.0.
