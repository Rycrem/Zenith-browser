'use strict';

// Notes de mise à jour affichées en bas de l'écran d'accueil (la version installée).
// Ajouter une entrée en tête à chaque nouvelle version : notes en français, en anglais dans `en`.
// Le PC (package.json) et l'APK (mobile/package.json) ont chacun leur version : app 'pc' ou
// 'android' dit à laquelle l'entrée appartient (sans app : les deux, comme avant 0.3.4).
const CHANGELOG = [
  {
    version: '0.3.20',
    app: 'android',
    notes: [
      'Les champs « fichier » des sites ouvrent enfin le choix d\'Android : fichiers, galerie ou appareil photo.',
      'Toucher la barre de recherche montre l\'adresse, ou la recherche faite sur une page de résultats, sans « go » devant.',
      'Recharger est dans le menu ⋮.',
      'Se connecter avec Google (sur claude.ai par exemple) fonctionne : la fenêtre de connexion s\'ouvre dans un onglet qui se referme seul à la fin.',
    ],
    en: [
      'File fields on websites now open Android\'s picker: files, gallery or camera.',
      'Tapping the search bar shows the address, or the search you made on a results page, with no "go" in front.',
      'Reload is in the ⋮ menu.',
      'Signing in with Google (on claude.ai for example) works: the sign-in window opens in a tab that closes itself at the end.',
    ],
  },
  {
    version: '0.3.14',
    app: 'pc',
    notes: [
      'Sur une page de résultats (DuckDuckGo, Google, Bing, Qwant), cliquer dans la barre d\'adresse montre la recherche faite plutôt que l\'adresse du moteur.',
    ],
    en: [
      'On a results page (DuckDuckGo, Google, Bing, Qwant), clicking the address bar shows the search you made instead of the engine\'s address.',
    ],
  },
  {
    version: '0.3.19',
    app: 'android',
    notes: [
      'Tirer la page vers le bas depuis son haut la recharge : un rond ↻ descend, et devient orange quand on peut lâcher.',
      'La barre de recherche est posée en bas, sous la page, au lieu de flotter par-dessus, et elle est plus fine. Elle ne se range plus.',
    ],
    en: [
      'Pulling the page down from its top reloads it: a ↻ circle comes down, and turns orange when you can let go.',
      'The search bar now sits at the bottom, below the page, instead of floating over it, and it is thinner. It no longer tucks away.',
    ],
  },
  {
    version: '0.3.13',
    app: 'pc',
    notes: [
      'La barre de commande rangée avec sa flèche ne ressort plus toute seule (changement d\'onglet, écran d\'accueil, fin de commande) : seulement avec la languette, en tapant ou avec Ctrl+K.',
      'Les boutons « détacher » et « fermer » de la console (DevTools) ne s\'affichent plus dans la barre du bas ; F12 et « devtools » restent là.',
      'La languette qui ressort la barre de commande est maintenant dans la barre du bas, à sa hauteur : elle ne dépasse plus sur la page. Les favoris s\'arrêtent avant elle, la suite est dans ».',
    ],
    en: [
      'The command bar tucked away with its arrow no longer comes back on its own (switching tabs, home screen, end of a command): only with the tab, by typing or with Ctrl+K.',
      'The console (DevTools) "detach" and "close" buttons no longer show in the bottom bar; F12 and "devtools" are still there.',
      'The tab that brings the command bar back now sits inside the bottom bar, at its height: it no longer overlaps the page. Bookmarks stop before it, the rest are under ».',
    ],
  },
  {
    version: '0.3.12',
    app: 'pc',
    notes: ['Barre de commande : le rond orange passe sur la flèche qui range la barre ; la flèche des dernières actions du terminal devient discrète.'],
    en: ['Command bar: the orange circle moves to the arrow that tucks the bar away; the terminal\'s latest actions arrow becomes discreet.'],
  },
  {
    version: '0.3.11',
    app: 'pc',
    notes: [
      'Bouton de mise à jour ↑ : il affiche d\'abord ce qu\'apporte la nouvelle version, puis Entrée lance la mise à jour.',
      'La flèche de la barre de commande ne lance plus la commande (Entrée le fait) : elle affiche les dernières actions du terminal, dans un volet qui défile.',
      'Le rond de chargement des onglets fait son tour sans repartir de zéro.',
      'La page « Ce site est inaccessible » ne s\'affiche plus sur un site qui marche (page qui cesse de charger, redirection…).',
    ],
    en: [
      'Update button ↑: it first shows what the new version brings, then Enter starts the update.',
      'The command bar arrow no longer runs the command (Enter does): it shows the terminal\'s latest actions, in a scrollable sheet.',
      'The loading circle in tabs completes its turn instead of restarting from zero.',
      'The "This site can\'t be reached" page no longer shows up on a site that works (page that stops loading, redirect…).',
    ],
  },
  {
    version: '0.3.18',
    app: 'android',
    notes: ['Un site qui ne charge pas (adresse introuvable, connexion refusée, hors ligne…) affiche maintenant une page qui explique pourquoi, avec le code d\'erreur, des pistes et un bouton Réessayer.'],
    en: ['A site that does not load (address not found, connection refused, offline…) now shows a page explaining why, with the error code, tips and a Try again button.'],
  },
  {
    version: '0.3.10',
    app: 'pc',
    notes: ['Un site qui ne charge pas (adresse introuvable, connexion refusée, délai dépassé, hors ligne…) affiche maintenant une page qui explique pourquoi, comme Chrome : le code d\'erreur, des pistes et un bouton Réessayer (ou reload). L\'adresse reste dans la barre, dans les onglets, le split, la navigation privée et les applis.'],
    en: ['A site that does not load (address not found, connection refused, timed out, offline…) now shows a page explaining why, like Chrome: the error code, tips and a Try again button (or reload). The address stays in the bar, in tabs, split view, private browsing and apps.'],
  },
  {
    version: '0.3.17',
    app: 'android',
    notes: ['Un site qui demande un nom d\'utilisateur et un mot de passe (authentification HTTP, comme Elasticsearch) ouvre maintenant une fenêtre de connexion au lieu de rester bloqué. Annuler affiche la réponse du site.'],
    en: ['A site that asks for a username and password (HTTP authentication, like Elasticsearch) now opens a sign-in box instead of getting stuck. Cancel shows the site\'s answer.'],
  },
  {
    version: '0.3.9',
    app: 'pc',
    notes: ['Un site ou un proxy qui demande un nom d\'utilisateur et un mot de passe (authentification HTTP, comme Elasticsearch) ouvre maintenant une fenêtre de connexion, dans les onglets, le split et les applis. Annuler affiche la réponse du site.'],
    en: ['A site or proxy that asks for a username and password (HTTP authentication, like Elasticsearch) now opens a sign-in box, in tabs, split view and apps. Cancel shows the site\'s answer.'],
  },
  {
    version: '0.3.16',
    app: 'android',
    notes: ['Barre de recherche : comme sur PC, la flèche ⌄ la range et la languette orange au bas de l\'écran la ressort. Elle ne se cache plus en faisant défiler la page.'],
    en: ['Search bar: like on PC, the ⌄ arrow tucks it away and the orange tab at the bottom of the screen brings it back. Scrolling the page no longer hides it.'],
  },
  {
    version: '0.3.15',
    app: 'android',
    notes: ['Écran pliable : en dépliant, Zenith garde l\'onglet en grand au lieu de passer en split. Le split reste dans le menu, et « proposer le split » dans Paramètres > Écran pliable.'],
    en: ['Foldable screen: unfolding keeps the tab full size instead of switching to split view. Split is still in the menu, and "propose split" in Settings > Foldable screen.'],
  },
  {
    version: '0.3.14',
    app: 'android',
    notes: ['Sur un site, la barre de recherche, le rond des onglets et ⋮ répondent de nouveau au toucher après que la barre s\'est cachée puis est revenue.'],
    en: ['On a site, the search bar, the tab count circle and ⋮ respond to taps again after the bar has hidden and come back.'],
  },
  {
    version: '0.3.13',
    app: 'android',
    notes: [
      'La barre de recherche flotte maintenant par-dessus la page, qui prend tout l\'écran.',
      'En descendant dans une page, la barre se cache ; elle revient dès qu\'on remonte.',
      'Lecteur de PDF : les boutons − ↔ + ↓ passent en haut à droite, pour ne pas être sous la barre.',
      'Appui prolongé sur une image : Zenith propose de l\'enregistrer (dans Téléchargements) ou de la copier.',
    ],
    en: [
      'The search bar now floats over the page, which uses the whole screen.',
      'Scrolling down a page hides the bar; it comes back as soon as you scroll up.',
      'PDF viewer: the − ↔ + ↓ buttons move to the top right, so the bar no longer covers them.',
      'Long-press an image: Zenith offers to save it (to Downloads) or copy it.',
    ],
  },
  {
    version: '0.3.12',
    app: 'android',
    notes: [
      'Les PDF s\'affichent dans l\'onglet, avec le lecteur de Zenith : lien en .pdf, adresse tapée ou PDF envoyé par un site. Zoom à deux doigts ou avec − / + , ↔ pour revenir à la largeur de l\'écran, ↓ pour le télécharger.',
      'Page des téléchargements : un PDF téléchargé s\'ouvre d\'un toucher dans ce même lecteur, dans un nouvel onglet.',
    ],
    en: [
      'PDFs show up in the tab, in Zenith\'s own viewer: .pdf links, typed addresses or PDFs sent by a site. Pinch or use − / + to zoom, ↔ to fit the screen width, ↓ to download it.',
      'Downloads page: a downloaded PDF opens in the same viewer, in a new tab, with one tap.',
    ],
  },
  {
    version: '0.3.11',
    app: 'android',
    notes: [
      'Glisser la barre de recherche vers le haut n\'ouvre plus le gestionnaire d\'onglets ; il s\'ouvre avec le rond du nombre d\'onglets.',
    ],
    en: [
      'Swiping the search bar up no longer opens the tab manager; it opens from the tab count circle.',
    ],
  },
  {
    version: '0.3.10',
    app: 'android',
    notes: [
      'Une notification « Téléchargement terminé » s\'affiche à la fin de chaque téléchargement ; un appui ouvre la page des téléchargements de Zenith.',
      'Barre de commande : un toucher sur une suggestion (hist, fav, help…) lance la commande tout de suite, sans Entrée ; avec du texte déjà tapé, il est ajouté à la commande.',
      'En ouvrant la barre depuis l\'adresse, l\'ancienne URL est entièrement sélectionnée : il suffit de taper pour la remplacer.',
    ],
    en: [
      'A “Download complete” notification shows up when each download finishes; tapping it opens Zenith\'s downloads page.',
      'Command bar: tapping a suggestion (hist, fav, help…) runs the command right away, without Enter; any text already typed is added to the command.',
      'Opening the bar from the address selects the whole old URL: just type to replace it.',
    ],
  },
  {
    version: '0.3.9',
    app: 'android',
    notes: [
      'Barre de commande : une croix ✕ la vide d\'un toucher, sans fermer le clavier.',
      'Les téléchargements générés par la page (blob:, data:, par exemple MEGA) marchent : Zenith écrit lui-même le fichier dans Téléchargements, avec son vrai nom.',
      'Nouvelle page des téléchargements dans l\'appli (menu ⋮ › Téléchargements) : avancement, ouvrir un fichier d\'un toucher, retirer de la liste, ouvrir le dossier.',
    ],
    en: [
      'Command bar: a ✕ clears it in one tap, without closing the keyboard.',
      'Downloads generated by the page (blob:, data:, e.g. MEGA) work: Zenith writes the file to Downloads itself, with its real name.',
      'New downloads page in the app (⋮ menu › Downloads): progress, open a file in one tap, remove from the list, open the folder.',
    ],
  },
  {
    version: '0.3.8',
    app: 'pc',
    notes: ['Clic droit sur une vidéo : « Image dans l\'image » la détache dans une petite fenêtre (même sur YouTube).'],
    en: ['Right-click on a video: “Picture in picture” pops it out into a small window (YouTube too).'],
  },
  {
    version: '0.3.7',
    app: 'pc',
    notes: [
      'La barre de commande ne revient plus quand la souris s\'approche : la flèche de la barre du bas la ressort.',
      'Elle se range seule après une commande qui change de page, mais reste ouverte après une commande qui affiche un résultat ; sa flèche la range.',
      'Elle disparaît plus vite, et la flèche pour la ressortir arrive aussitôt.',
      'La barre n\'affiche plus l\'adresse de la page : seulement le logo du site et « Commande ».',
    ],
    en: [
      'The command bar no longer comes back when the mouse gets close: the arrow on the bottom bar brings it back.',
      'It tucks itself away after a command that changes the page, but stays open after a command that shows a result; its arrow tucks it away.',
      'It disappears faster, and the arrow to bring it back shows up right away.',
      'The bar no longer shows the page address: just the site\'s logo and “Command”.',
    ],
  },
  {
    version: '0.3.8',
    app: 'android',
    notes: ['Les vidéos passent en plein écran (YouTube et les autres sites), en paysage ; le retour ou le bouton de la vidéo en sort.'],
    en: ['Videos go full screen (YouTube and other sites), in landscape; back or the video\'s own button exits.'],
  },
  {
    version: '0.3.6',
    app: 'pc',
    notes: [
      'Barres du haut et du bas sombres : l\'onglet affiché devient une pastille grise arrondie, les favoris du bas des pastilles grises.',
      'Barre de commande plus compacte : le logo du site (la maison à l\'accueil), la commande et le > orange.',
      'Rangée en mode manuel, la barre ne laisse plus qu\'une fine excroissance de la barre du bas, avec une flèche pour la ressortir.',
      'Accueil et réglages en cartes aux bords ronds, les commandes dans des pastilles.',
    ],
    en: [
      'Dark top and bottom bars: the shown tab becomes a rounded grey pill, bottom favorites grey pills.',
      'More compact command bar: the site\'s logo (the house on the home screen), the command and the orange >.',
      'Tucked away in manual mode, the bar leaves only a thin bump on the bottom bar, with an arrow to bring it back.',
      'Home and settings in rounded cards, commands in pills.',
    ],
  },
  {
    version: '0.3.5',
    app: 'pc',
    notes: [
      'La barre de commande flotte par-dessus la page au lieu de la pousser vers le haut : la page garde toute la hauteur.',
      'La barre s\'efface après chaque chargement de page (lien cliqué, résultat de « brows »…), plus seulement après une commande.',
      'Le résultat d\'une commande s\'affiche juste au-dessus de la barre, à sa largeur, comme si elle s\'agrandissait.',
      'Sans retour à la souris (Réglages › Terminal), une flèche dans la barre la range et un petit onglet orange à la loupe, sur la barre du bas, la ressort.',
      'Le menu ⋮ quitte la barre de commande.',
    ],
    en: [
      'The command bar floats over the page instead of pushing it up: the page keeps its full height.',
      'The bar fades out after every page load (clicked link, “brows” result…), not only after a command.',
      'A command\'s output shows right above the bar, at its width, as if the bar grew.',
      'Without mouse return (Settings › Terminal), an arrow in the bar tucks it away and a small orange magnifier tab on the bottom bar brings it back.',
      'The ⋮ menu leaves the command bar.',
    ],
  },
  {
    version: '0.3.7',
    app: 'android',
    notes: [
      'Nouvelle barre de recherche : le nombre d\'onglets dans un rond à gauche, la barre avec le site et le > orange, le menu ⋮ dans un rond à droite.',
      'Accueil au style du PC : commandes, favoris récents et nouveautés dans des cartes aux bords ronds.',
      'VPN intégré : importe le profil WireGuard (.conf) de ton fournisseur dans Paramètres › VPN, puis connecte-toi depuis Zenith, pour Zenith seul ou pour tout le téléphone, sans autre appli.',
      'Navigation privée : seuls les onglets privés se voient, la page est masquée dans les applis récentes (et les captures d\'écran sont bloquées), et « tout fermer » y met fin.',
      'Vue des onglets : glisse un onglet à gauche ou à droite pour le fermer ; la croix est plus grande.',
      'Un retour ferme le clavier et la barre de commande d\'un coup.',
      'Les paramètres s\'ouvrent dans un petit panneau, comme le menu ⋮.',
      'Paramètres › Général : faire de Zenith le navigateur par défaut.',
      'Fold déplié : la colonne d\'onglets ne se coupe plus en deux quand on la replie.',
    ],
    en: [
      'New search bar: the tab count in a circle on the left, the bar with the site and the orange >, the ⋮ menu in a circle on the right.',
      'Home screen in the PC style: commands, recent favorites and what\'s new in rounded cards.',
      'Built-in VPN: import your provider\'s WireGuard profile (.conf) in Settings › VPN, then connect from Zenith, for Zenith only or the whole phone, with no other app.',
      'Private browsing: only private tabs are shown, the page is hidden in recent apps (and screenshots are blocked), and “close all” ends it.',
      'Tabs view: swipe a tab left or right to close it; the cross is bigger.',
      'Back closes the keyboard and the command bar at once.',
      'Settings open in a small panel, like the ⋮ menu.',
      'Settings › General: make Zenith the default browser.',
      'Unfolded Fold: the tab column no longer gets cut in half when you fold it away.',
    ],
  },
  {
    version: '0.3.6',
    app: 'android',
    notes: ['Barre de recherche : le texte tapé n\'est plus effacé quand le clavier bouge, et le retour ferme bien le clavier puis la barre.'],
    en: ['Search bar: typed text is no longer wiped when the keyboard moves, and back properly closes the keyboard, then the bar.'],
  },
  {
    version: '0.3.5',
    app: 'android',
    notes: ['La barre de recherche se place juste au-dessus du clavier dès qu\'il s\'ouvre (elle montait trop haut).'],
    en: ['The search bar sits right above the keyboard as soon as it opens (it used to go too high).'],
  },
  {
    version: '0.3.4',
    app: 'pc',
    notes: [
      'Le terminal devient une barre de commande arrondie, centrée au-dessus de la barre du bas, comme sur le mobile : le site, la commande, > pour la lancer et ⋮ pour le menu.',
      'Après une recherche, la barre s\'efface en fondu quand la page a fini de charger (au plus tard au bout de 5 s) et la page prend toute la place ; elle revient quand la souris s\'approche du bas.',
      'Réglages › Terminal : cacher ou non la barre après une recherche, le délai avant le fondu, et la faire revenir à la souris ou avec un chevron au-dessus de la barre du bas (commande « term »).',
      'La mise à jour disponible s\'affiche en flèche verte à gauche de la barre de commande.',
    ],
    en: [
      'The terminal becomes a rounded command bar, centred above the bottom bar, like on mobile: the site, the command, > to run it and ⋮ for the menu.',
      'After a search, the bar fades out once the page has loaded (after 5 s at most) and the page takes the whole space; it comes back when the mouse nears the bottom.',
      'Settings › Terminal: whether the bar hides after a search, the delay before it fades, and whether it comes back with the mouse or with a chevron above the bottom bar (“term” command).',
      'An available update shows as a green arrow at the left of the command bar.',
    ],
  },
  {
    version: '0.3.4',
    app: 'android',
    notes: [
      'L\'APK a désormais sa propre version et ses propres publications (« Zenith Android ») : une nouveauté du mobile ne refait plus l\'installateur PC, et inversement.',
      'Le clavier ne cache plus la barre de recherche : l\'interface remonte au-dessus.',
      'Les sites s\'arrêtent au-dessus de la barre de recherche au lieu de passer dessous.',
      'Le bouton des onglets passe à droite de la barre de recherche.',
      'Au lancement, Zenith ouvre un nouvel onglet ; les onglets de la dernière fois ne se chargent que quand on les ouvre.',
      'Vue des onglets : un aperçu de chaque page, et « tout fermer » ferme tous les onglets d\'un coup.',
      'Fold déplié : ‹ pour replier la colonne d\'onglets est en bas ; on la replie aussi en la glissant vers la gauche. La languette se déplace le long du bord en la faisant glisser, et la rouvre d\'un toucher ou d\'un glissement vers la droite.',
    ],
    en: [
      'The APK now has its own version and its own releases (“Zenith Android”): a mobile change no longer rebuilds the PC installer, and vice versa.',
      'The keyboard no longer hides the search bar: the interface moves up above it.',
      'Sites stop above the search bar instead of going under it.',
      'The tabs button moves to the right of the search bar.',
      'At launch, Zenith opens a new tab; last time\'s tabs only load when you open them.',
      'Tabs view: a preview of each page, and “close all” closes every tab at once.',
      'Unfolded Fold: ‹ to fold the tab column is now at the bottom; you can also swipe the column to the left. The tab on the edge can be dragged along it, and brings the column back with a tap or a swipe to the right.',
    ],
  },
  {
    version: '0.3.3',
    notes: [
      'Android, Fold déplié : ‹ en haut de la colonne d\'onglets la replie, et la languette › sur le bord gauche la rouvre.',
      'Android : « vérifier » dans Paramètres › À propos cherche une mise à jour et propose de l\'installer.',
      'Android : nouvelle commande update (et update install), comme sur le PC.',
      'Android : la vérification de mise à jour au démarrage marche enfin (la réponse de GitHub était mal lue).',
    ],
    en: [
      'Android, unfolded Fold: ‹ at the top of the tab column folds it away, and the › tab on the left edge brings it back.',
      'Android: “check” in Settings › About looks for an update and offers to install it.',
      'Android: new update command (and update install), as on the PC.',
      'Android: the update check at startup finally works (GitHub\'s answer was misread).',
    ],
  },
  {
    version: '0.3.1',
    notes: [
      'La réponse d\'une commande s\'affiche dans un volet aux bords ronds qui monte au-dessus du terminal (au-dessus de la pastille sur Android) ; la croix, Échap ou un clic à côté le ferme.',
      'Android : les sites s\'affichent enfin (ils restaient cachés derrière l\'interface).',
      'Android : plein écran complet, sans les barres du système (un glissement depuis le bord les montre un instant).',
      'Android : le menu ⋮ ne prend plus toute la hauteur et ses icônes sont plus grandes.',
      'Android : les résultats de recherche montrent le titre, l\'adresse et un extrait de chaque page ; avec Google (ou Bing, Qwant) comme moteur, sa propre page s\'ouvre, comme sur le PC.',
      'Android : Fold déplié, les pages se placent bien à côté de la colonne d\'onglets.',
      'Android : tout apparaît et disparaît avec une animation (panneaux, menu, réglages, pages, barre de recherche).',
    ],
    en: [
      'A command\'s output shows up in a panel with rounded corners that slides up above the terminal (above the pill on Android); the cross, Esc or a click outside closes it.',
      'Android: sites finally show up (they stayed hidden behind the interface).',
      'Android: true full screen, without the system bars (a swipe from the edge shows them for a moment).',
      'Android: the ⋮ menu no longer takes the whole height and its icons are bigger.',
      'Android: search results show each page\'s title, address and a snippet; with Google (or Bing, Qwant) as the engine, its own page opens, as on the PC.',
      'Android: on an unfolded Fold, pages sit right next to the tab column.',
      'Android: everything appears and disappears with an animation (panels, menu, settings, pages, find bar).',
    ],
  },
  {
    version: '0.3.0',
    notes: [
      'Zenith arrive sur Android (APK dans la Release) : le site en plein écran, une pastille en bas avec le cadenas du certificat, l\'adresse, > pour le terminal et ⋮ pour le menu.',
      'Menu ⋮ : nouvel onglet, navigation privée, VPN, historique, téléchargements, favoris, onglets récents, zoom, partager, rechercher sur la page, traduire, raccourci sur l\'écran d\'accueil, version ordinateur et paramètres.',
      'Pensé pour les téléphones pliables : écran fermé, ou ouvert avec la colonne d\'onglets et le split proposé en dépliant.',
      'Nouvelle commande vpn (et page « settings vpn ») : choisir son appli de VPN (Hotspot Shield, Proton VPN, NordVPN…), l\'ouvrir, voir si un VPN est actif.',
      'La réponse d\'une commande s\'affiche sur une page de résultats, avec les commandes précédentes de l\'onglet ; Échap ou un clic dans la page revient au site.',
      'Le terminal a un fond gris.',
      'Quand une mise à jour est disponible au démarrage, un bouton vert « update » apparaît à gauche du terminal ; sur Android, Zenith propose de l\'installer.',
    ],
    en: [
      'Zenith comes to Android (APK in the Release): the site full screen, a pill at the bottom with the certificate padlock, the address, > for the terminal and ⋮ for the menu.',
      '⋮ menu: new tab, private browsing, VPN, history, downloads, bookmarks, recent tabs, zoom, share, find in page, translate, home screen shortcut, desktop site and settings.',
      'Made for foldable phones: closed screen, or open with the tab column and split offered when unfolding.',
      'New vpn command (and “settings vpn” page): pick your VPN app (Hotspot Shield, Proton VPN, NordVPN…), open it, see whether a VPN is active.',
      'A command\'s output is shown on a results page, with the tab\'s previous commands; Esc or a click in the page goes back to the site.',
      'The terminal has a gray background.',
      'When an update is available at startup, a green “update” button shows up left of the terminal; on Android, Zenith offers to install it.',
    ],
  },
  {
    version: '0.2.14',
    notes: [
      'Un cadenas dans la barre d\'adresse, entre ↻ et l\'adresse, montre le certificat du site : à qui il est délivré, par qui, ses dates, son empreinte et sa chaîne.',
      'Le cadenas est rouge et ouvert pour un site en HTTP ou un certificat refusé ; le certificat s\'ouvre aussi dans le visualiseur de Windows ou se copie.',
    ],
    en: [
      'A padlock in the address bar, between ↻ and the address, shows the site\'s certificate: who it is issued to, by whom, its dates, its fingerprint and its chain.',
      'The padlock is red and open for an HTTP site or a rejected certificate; the certificate can also be opened in the Windows viewer or copied.',
    ],
  },
  {
    version: '0.2.13',
    notes: [
      'Le logo des sites s\'affiche plus souvent, comme dans Chrome : icône envoyée sans le bon type, première icône introuvable ou site sans icône déclarée (/favicon.ico).',
    ],
    en: [
      'Site logos show up more often, as in Chrome: icon sent without the right type, first icon missing, or site with no declared icon (/favicon.ico).',
    ],
  },
  {
    version: '0.2.12',
    notes: [
      'Sécurité : moteur Chromium mis à jour (Electron 44.11.6), avec le correctif d\'une faille déjà exploitée sur le web (CVE-2026-125350).',
      'Outils de construction de l\'installateur mis à jour.',
      'Le terminal tient sur une seule ligne : la commande seule, et à sa droite une question quand elle attend une réponse.',
      'Caché, le terminal ne se rouvre plus tout seul : seulement par Ctrl+², Ctrl+K, un nouvel onglet ou une question qui attend une réponse.',
      'Popup des favoris : la ligne d\'aide du bas est retirée.',
      'Nouvelle invite du terminal : une pastille avec le logo du site (une maison à l\'accueil) et son nom, à la place de « root@accueil ».',
      'Barre du bas : le bouton des téléchargements a la même taille que les autres, et tous les boutons sont espacés de 14 px.',
    ],
    en: [
      'Security: Chromium engine updated (Electron 44.11.6), with the fix for a flaw already exploited on the web (CVE-2026-125350).',
      'Installer build tools updated.',
      'The terminal fits on a single line: just the command, with a question on its right when one is waiting for an answer.',
      'Once hidden, the terminal no longer reopens by itself: only with Ctrl+`, Ctrl+K, a new tab or a question waiting for an answer.',
      'Bookmarks popup: the help line at the bottom is removed.',
      'New terminal prompt: a pill with the site logo (a house on the home screen) and its name, instead of "root@home".',
      'Bottom bar: the downloads button is the same size as the others, and all buttons are 14 px apart.',
    ],
  },
  {
    version: '0.2.11',
    notes: [
      'Clic droit sur le bouton ↻ de la barre d\'adresse : recharger, ou recharger sans le cache.',
      'Barre des favoris : les dossiers retrouvent leur flèche ▴ et leur nom en blanc.',
      'Les sous-dossiers des favoris s\'ouvrent dans une liste collée sur le côté, au clic ou quand la souris reste dessus.',
    ],
    en: [
      'Right-click on the ↻ button of the address bar: reload, or reload without the cache.',
      'Bookmarks bar: folders get their ▴ arrow back, with their name in white.',
      'Bookmark subfolders open in a list docked to the side, on click or when the mouse rests on them.',
    ],
  },
  {
    version: '0.2.10',
    notes: [
      'Barre des favoris : fond noir pour tous les favoris, les dossiers en texte ambre et sans icône.',
      'Un dossier de la barre s\'ouvre tout seul quand la souris reste dessus, ses sous-dossiers aussi ; sa liste se ferme quand la souris la quitte.',
      'Une loupe, tout à gauche de la barre du bas, cherche dans tous les favoris.',
      'Nouveau style des popups (favoris, téléchargements, extensions, son, suggestions…) : coins arrondis et lignes surlignées en douceur.',
    ],
    en: [
      'Bookmarks bar: black background for every bookmark, folders in amber text without an icon.',
      'A folder of the bar opens by itself when the mouse rests on it, its subfolders too; its list closes when the mouse leaves it.',
      'A magnifier, far left of the bottom bar, searches all bookmarks.',
      'New popup style (bookmarks, downloads, extensions, sound, suggestions…): rounded corners and softly highlighted rows.',
    ],
  },
  {
    version: '0.2.9',
    notes: [
      'Le clic molette ferme l\'onglet du premier coup, même pendant qu\'une page charge ou change de titre.',
      'La pastille des non-lus des applis (WhatsApp, Messages, Discord…) ne clignote plus quand un message arrive.',
      'Sous Windows, le clic molette ferme aussi le seul onglet de la fenêtre.',
      'Les favoris sont dans la barre du bas, avec le logo de leur site : un clic les ouvre (Ctrl+clic ou clic molette : nouvel onglet), un glisser les range. Un dossier ouvre sa liste au-dessus de la barre, » montre ceux qui ne tiennent pas et « Gérer les favoris… » ouvre la popup complète. « fav » ouvre cette popup au lieu d\'un onglet.',
    ],
    en: [
      'Middle-click closes the tab on the first try, even while a page is loading or changing its title.',
      'The unread badge of the apps (WhatsApp, Messages, Discord…) no longer blinks when a message arrives.',
      'On Windows, middle-click also closes the only tab of the window.',
      'Bookmarks now sit in the bottom bar, with their site\'s logo: a click opens them (Ctrl+click or middle-click: new tab), dragging reorders them. A folder opens its list above the bar, » shows the ones that don\'t fit and “Manage favorites…” opens the full popup. “fav” opens that popup instead of a tab.',
    ],
  },
  {
    version: '0.2.8',
    notes: [
      'Une appli installée (PWA) déjà ouverte revient au premier plan quand on la relance (menu Démarrer, recherche Windows, Bureau ou « pwa n »), au lieu d\'ouvrir une deuxième fenêtre.',
    ],
    en: [
      'An installed app (PWA) that is already open comes back to the front when launched again (Start menu, Windows search, Desktop or “pwa n”), instead of opening a second window.',
    ],
  },
  {
    version: '0.2.7',
    notes: [
      'Installer un site comme une appli (PWA) : quand le site le permet, un bouton apparaît à gauche de ☆ dans la barre d\'adresse. L\'appli s\'ouvre dans sa propre fenêtre, depuis un raccourci du Bureau et du menu Démarrer ou « pwa n » ; « pwa rm n » la désinstalle.',
      'Ctrl+clic ouvre toujours le lien dans un onglet juste à côté de l\'onglet courant.',
      'Retour arrière avec le bouton de la souris : un seul clic ne recule plus que d\'une page, même sur un site lent (il pouvait reculer de plusieurs pages, jusqu\'à l\'accueil).',
      'Retour arrière dans un onglet ouvert par un site (résultats ouverts dans un nouvel onglet) : retour à la page d\'où il vient au lieu de l\'accueil.',
      'Le player du son reste affiché quand la vidéo ou la musique est en pause, avec son réglage du volume.',
      'Un onglet glissé hors de la fenêtre ne reste plus collé à la souris une fois le bouton relâché.',
      'La popup des téléchargements se ferme quand on clique ailleurs.',
      'Nouvelle commande « ps » : ce que fait chaque processus de Zenith (onglet, extension, appli, réseau…), sa mémoire et son PID du Gestionnaire des tâches.',
    ],
    en: [
      'Install a site as an app (PWA): when the site allows it, a button appears left of ☆ in the address bar. The app opens in its own window, from a Desktop and Start menu shortcut or “pwa n”; “pwa rm n” uninstalls it.',
      'Ctrl+click always opens the link in a tab right next to the current one.',
      'Mouse back button: one click now goes back one page only, even on a slow site (it could go back several pages, down to the home screen).',
      'Going back in a tab opened by a site (results opened in a new tab) now returns to the page it came from instead of the home screen.',
      'The audio player stays visible while the video or music is paused, with its volume control.',
      'A tab dragged out of the window no longer stays stuck to the mouse once the button is released.',
      'The downloads popup closes when you click elsewhere.',
      'New “ps” command: what each Zenith process does (tab, extension, app, network…), its memory and its Task Manager PID.',
    ],
  },
  {
    version: '0.2.6',
    notes: [
      'Barre du bas : les applis épinglées sont espacées comme les extensions, flèche du tiroir comprise.',
    ],
    en: [
      'Bottom bar: pinned apps are now spaced like extensions, including after the apps arrow.',
    ],
  },
  {
    version: '0.2.5',
    notes: [
      'Nadir, l\'assistant IA local, est retiré : son étoile, sa commande, ses réglages et son raccourci Ctrl+Maj+A disparaissent. Ses modèles téléchargés et ses discussions sont effacés au lancement, ce qui libère plusieurs Go. « ia <question> » reste là.',
      'Barre du bas : le séparateur entre les applis épinglées et les extensions a maintenant le même espace des deux côtés.',
    ],
    en: [
      'Nadir, the local AI assistant, is removed: its star, command, settings and Ctrl+Shift+A shortcut are gone. Its downloaded models and conversations are deleted at startup, freeing several GB. "ia <question>" is still there.',
      'Bottom bar: the separator between pinned apps and extensions now has the same spacing on both sides.',
    ],
  },
  {
    version: '0.2.4',
    notes: [
      'Split : l\'onglet affiché passe dans l\'écran de droite et son voisin s\'affiche à gauche, au lieu d\'ouvrir un nouvel onglet.',
      'Gmail : l\'appli utilise les mêmes comptes Google que le site ouvert dans les onglets (il faut s\'y reconnecter une fois si l\'appli avait un compte à part).',
      'Gmail : un compte ajouté depuis l\'appli (« Ajouter un autre compte ») s\'affiche dans l\'appli une fois la connexion finie, au lieu de disparaître avec sa fenêtre ; changer de compte reste dans l\'appli.',
    ],
    en: [
      'Split: the tab shown moves to the right pane and its neighbour shows on the left, instead of opening a new tab.',
      'Gmail: the app uses the same Google accounts as the site open in tabs (sign in there once if the app had a separate account).',
      'Gmail: an account added from the app ("Add another account") shows in the app once signed in, instead of disappearing with its window; switching accounts stays in the app.',
    ],
  },
  {
    version: '0.2.3',
    notes: [
      'Téléchargements : un fichier fini se glisse hors de la popup ↓ (ou de l\'écran dl) vers le bureau, un dossier ou le champ d\'envoi d\'un site, et y est copié.',
      'Applis épinglées : la pastille de messages non lus reste entière dans la barre du bas au lieu d\'être coupée en haut.',
      'Applis (WhatsApp, Messages, Gmail, Chat, Discord) : zoom avec − et + dans leur barre, Ctrl+molette, Ctrl + / - / 0 ou « whatsapp zoom 125 » ; gardé pour chaque appli.',
      'Split : chaque écran a sa propre barre d\'adresse, avec ses boutons, au-dessus de son terminal.',
      'Windows : le seul onglet d\'une fenêtre la déplace comme sa barre de titre (aimantation sur les bords, agrandissement en haut de l\'écran) ; lâchée sur la barre d\'onglets d\'une autre fenêtre, elle s\'y fusionne toujours.',
      'DevTools : dans l\'onglet Network, clic droit sur une requête, « Rejouer la requête (Replay XHR) » ou « Modifier et rejouer… » pour changer la méthode, l\'adresse, les en-têtes ou le corps avant de la renvoyer.',
    ],
    en: [
      'Downloads: a finished file can be dragged out of the ↓ popup (or the dl screen) to the desktop, a folder or a site\'s upload field, and is copied there.',
      'Pinned apps: the unread badge stays whole in the bottom bar instead of being cut off at the top.',
      'Apps (WhatsApp, Messages, Gmail, Chat, Discord): zoom with − and + in their bar, Ctrl+wheel, Ctrl + / - / 0 or "whatsapp zoom 125"; kept for each app.',
      'Split: each pane has its own address bar, with its buttons, above its terminal.',
      'Windows: the only tab of a window moves it like its title bar (snapping to the edges, maximizing at the top of the screen); dropped on another window\'s tab bar, it still merges into it.',
      'DevTools: in the Network tab, right-click a request, "Replay request (Replay XHR)" or "Edit and replay…" to change the method, address, headers or body before sending it again.',
    ],
  },
  {
    version: '0.2.2',
    notes: [
      'Recherche (brows) : sans réponse de DuckDuckGo au bout de 8 secondes, Zenith réessaie une fois, puis ouvre la page DuckDuckGo au lieu d\'attendre longtemps pour finir sur « net::ERR_TIMED_OUT ».',
      'Recherches lancées à la suite : seule la dernière s\'affiche, une réponse en retard d\'une recherche précédente est ignorée.',
    ],
    en: [
      'Search (brows): if DuckDuckGo does not answer within 8 seconds, Zenith retries once, then opens the DuckDuckGo page instead of waiting a long time and ending with "net::ERR_TIMED_OUT".',
      'Searches typed one after another: only the last one is shown, a late answer from an earlier search is ignored.',
    ],
  },
  {
    version: '0.2.1',
    notes: [
      'Aperçu des onglets : la souris 2 secondes sur un onglet montre en dessous une image de sa page, son titre et son adresse ; à régler dans les réglages ou avec « preview on|off|secondes ».',
      'Onglets : un titre trop long pour l\'onglet se termine par « … » au lieu d\'être coupé net.',
      'Glisser le dernier onglet d\'une fenêtre en plein écran : la fenêtre sort vraiment du plein écran et suit la souris jusqu\'à l\'autre fenêtre.',
      'Onglet glissé hors de sa fenêtre : tout en haut de l\'écran, un cadre translucide couvre l\'écran, comme sous Windows, pour montrer que la fenêtre s\'agrandira si on la lâche là.',
    ],
    en: [
      'Tab preview: hovering a tab for 2 seconds shows an image of its page, its title and address below it; set it in settings or with "preview on|off|seconds".',
      'Tabs: a title too long for its tab ends with "…" instead of being cut off.',
      'Dragging the last tab of a full-screen window: the window really leaves full screen and follows the mouse to the other window.',
      'Tab dragged out of its window: at the very top of the screen, a translucent frame covers the screen, like in Windows, to show that the window will be maximized if dropped there.',
    ],
  },
  {
    version: '0.1.69',
    notes: [
      'Site au certificat non reconnu (certificat d\'entreprise, autosigné, expiré…) : au lieu d\'une page vide, Zenith affiche l\'avertissement « Votre connexion n\'est pas privée », comme Chrome. « Paramètres avancés » puis « Continuer vers le site (dangereux) », ou la commande unsafe, ouvre quand même ce site jusqu\'à la fermeture de Zenith.',
    ],
    en: [
      'Site with an untrusted certificate (company, self-signed, expired…): instead of a blank page, Zenith shows the "Your connection is not private" warning, like Chrome. "Advanced" then "Proceed to the site (unsafe)", or the unsafe command, opens that site anyway until Zenith is closed.',
    ],
  },
  {
    version: '0.1.68',
    notes: [
      'Onglets : trop nombreux, ils rétrécissent de nouveau ensemble, mais remplissent toujours toute la barre (plus de barre à moitié vide) ; trop étroits, ils ne montrent que l\'icône du site et ×.',
      'Onglets : l\'anneau de chargement prend exactement la place de l\'icône du site.',
    ],
    en: [
      'Tabs: when there are too many, they shrink together again, but always fill the whole bar (no more half-empty bar); too narrow, they show only the site icon and ×.',
      'Tabs: the loading ring takes exactly the place of the site icon.',
    ],
  },
  {
    version: '0.1.67',
    notes: [
      'Onglets : tous gardent toujours leur taille normale ; trop nombreux, la barre défile.',
      'Réglages : une barre de recherche qui cherche dans toutes les pages, Ctrl+, pour les ouvrir, Ctrl+Pg.suiv / Ctrl+Pg.préc pour changer de page.',
      'Réglages : les raccourcis sont rangés par catégorie (Terminal, Onglets, Navigation…), chacune avec sa page.',
      'Split : la barre d\'adresse et ses boutons passent juste au-dessus du terminal, sur toute sa largeur.',
      'Glisser le dernier onglet d\'une fenêtre en plein écran la remet en taille normale ; posé sur une fenêtre en plein écran, celle-ci y reste.',
      'Applis de discussion : chacune garde sa propre taille jusqu\'au redémarrage de Zenith ; le plein écran ne dure que tant que l\'appli est ouverte.',
      'Téléchargements : un bouton rouge corbeille supprime le fichier de l\'ordinateur (aussi « dl del n »).',
    ],
    en: [
      'Tabs: all of them always keep their normal size; when there are too many, the bar scrolls.',
      'Settings: a search bar that looks through every page, Ctrl+, to open them, Ctrl+PgDn / Ctrl+PgUp to switch pages.',
      'Settings: shortcuts are sorted by category (Terminal, Tabs, Navigation…), each with its own page.',
      'Split: the address bar and its buttons move just above the terminal, across its whole width.',
      'Dragging the last tab of a full-screen window brings it back to normal size; dropped on a full-screen window, that one stays full screen.',
      'Chat apps: each keeps its own size until Zenith restarts; full screen only lasts while the app is open.',
      'Downloads: a red trash button deletes the file from the computer (also "dl del n").',
    ],
  },
  {
    version: '0.1.66',
    notes: [
      'Nouveau réglage « Suivre le thème de Windows » (désactivé par défaut) : Zenith passe en jour ou en nuit en même temps que Windows (aussi « mode systeme »).',
    ],
    en: [
      'New "Follow the Windows theme" setting (off by default): Zenith switches to day or night along with Windows (also "mode systeme").',
    ],
  },
  {
    version: '0.1.65',
    notes: [
      'Fermer le dernier onglet ferme la fenêtre, et Zenith si c\'est la dernière (réglage « lasttab », activé par défaut).',
      'Applis de discussion : plus de notifications à l\'écran, seulement un point rouge sur la flèche et sur l\'appli.',
      'Onglets rétrécis : juste l\'icône et ×, à la largeur de ce contenu.',
      'Fenêtre agrandie ou en plein écran : son dernier onglet se glisse de nouveau pour la déplacer.',
      'Nouvelle page Raccourcis dans les réglages (et commande « keys ») : chaque raccourci clavier se change, se retire ou revient à celui par défaut.',
    ],
    en: [
      'Closing the last tab closes the window, and Zenith if it is the last one ("lasttab" setting, on by default).',
      'Chat apps: no more on-screen notifications, just a red dot on the arrow and on the app.',
      'Shrunk tabs: just the icon and ×, as narrow as that content.',
      'Maximized or full-screen window: dragging its last tab moves it again.',
      'New Shortcuts page in settings (and "keys" command): every keyboard shortcut can be changed, removed or reset to its default.',
    ],
  },
  {
    version: '0.1.64',
    notes: [
      'Gmail et Google Chat rejoignent WhatsApp, Messages et Discord dans le tiroir des applis (commandes « gmail » et « chat »).',
      'Applis de discussion : un clic ailleurs ferme l\'appli et fait aussi son effet (onglet, lien, bouton) du premier coup.',
      'Tiroir des applis : même fond et mêmes bordures que celui des extensions, sans le message d\'aide.',
      'Onglets : une bordure à droite et en bas pour mieux les distinguer, et une marge en haut pour déplacer la fenêtre.',
      'Fermer un onglet ne fait plus réapparaître le terminal caché.',
      'Réglages : hors de l\'écran d\'accueil, ils s\'ouvrent dans un nouvel onglet.',
      'Tiroir des applis : glisser une appli sur une autre change leur ordre.',
      'Applis de discussion : le bouton ⛶ les ouvre en plein écran (et ❐ les remet à leur taille).',
    ],
    en: [
      'Gmail and Google Chat join WhatsApp, Messages and Discord in the apps drawer ("gmail" and "chat" commands).',
      'Chat apps: clicking elsewhere closes the app and also does its job (tab, link, button) on the first click.',
      'Apps drawer: same background and borders as the extensions one, without the help text.',
      'Tabs: a border on the right and bottom to tell them apart, and a margin on top to move the window.',
      'Closing a tab no longer brings back the hidden terminal.',
      'Settings: away from the home screen, they open in a new tab.',
      'Apps drawer: drag an app onto another to change their order.',
      'Chat apps: the ⛶ button opens them full screen (and ❐ restores their size).',
    ],
  },
  {
    version: '0.1.63',
    notes: [
      'Google Messages : la connexion Google n\'affiche plus « Ce navigateur ou cette application ne sont peut-être pas sécurisés ».',
    ],
    en: [
      'Google Messages: Google sign-in no longer says "This browser or app may not be secure".',
    ],
  },
  {
    version: '0.1.62',
    notes: [
      'Connexion Google : le bouton « Se connecter avec Google » ne revient plus aussitôt à la page du site (Google Messages compris).',
      'Applis de discussion : un clic ailleurs dans la fenêtre referme le tiroir.',
    ],
    en: [
      'Google sign-in: the "Sign in with Google" button no longer bounces straight back to the site (Google Messages included).',
      'Chat apps: clicking elsewhere in the window closes the drawer.',
    ],
  },
  {
    version: '0.1.61',
    notes: [
      'Discord et Google Messages : la fenêtre Sécurité Windows (clé d\'accès) ne s\'ouvre plus toute seule à chaque lancement.',
      '« Se connecter avec Google » sur les sites : le bouton ouvre de nouveau la fenêtre de connexion Google.',
    ],
    en: [
      'Discord and Google Messages: the Windows Security (passkey) window no longer pops up on every launch.',
      '"Sign in with Google" on websites: the button opens the Google sign-in window again.',
    ],
  },
  {
    version: '0.1.60',
    notes: [
      'Google Messages : « Se connecter » ouvre enfin la fenêtre de connexion Google (elle était bloquée par le tiroir).',
    ],
    en: [
      'Google Messages: "Sign in" now opens the Google sign-in window (the drawer was blocking it).',
    ],
  },
  {
    version: '0.1.59',
    notes: [
      'Google Messages : la connexion avec un compte Google ne revient plus en boucle à la page « Se connecter ».',
    ],
    en: [
      'Google Messages: signing in with a Google account no longer loops back to the "Sign in" page.',
    ],
  },
  {
    version: '0.1.58',
    notes: [
      'Google Meet (et les autres sites d\'appel) demande le micro et la caméra dans le terminal au lieu de se croire bloqué.',
      'La connexion Google marche dans Google Messages et dans les fenêtres de connexion ouvertes par un site.',
      'WhatsApp, Messages et Discord s\'ouvrent en 16:9 ; tire un bord du tiroir pour changer sa taille, elle est gardée.',
      'Clic droit sur un favori de la popup : « Ouvrir le lien dans un nouvel onglet ».',
      'Une page arrêtée par le bloqueur de pub (lien d\'affiliation, pistage) propose d\'y aller quand même, vers le site d\'arrivée.',
      'Animations : les onglets changent de largeur en douceur, le terminal se replie et se déplie, et une vidéo glisse vers le plein écran.',
    ],
    en: [
      'Google Meet (and other calling sites) asks for the microphone and camera in the terminal instead of thinking it is blocked.',
      'Google sign-in works in Google Messages and in sign-in windows opened by a site.',
      'WhatsApp, Messages and Discord open in 16:9; drag an edge of the drawer to resize it, the size is kept.',
      'Right-click a bookmark in the popup: "Open link in new tab".',
      'A page stopped by the ad blocker (affiliate link, tracking) offers to go there anyway, to the destination site.',
      'Animations: tabs change width smoothly, the terminal folds and unfolds, and a video slides into fullscreen.',
    ],
  },
  {
    version: '0.1.57',
    notes: [
      'WhatsApp, Google Messages et Discord dans Zenith : la flèche ⌃ de la barre du bas ouvre le tiroir des applis, et un clic ouvre l\'appli au-dessus de la barre.',
      'Clic droit « Épingler à la barre » ou glisser une appli jusqu\'à la barre pour garder son icône à côté de la flèche, avec ses messages non lus.',
      'Commandes « whatsapp », « messages » et « discord » (pin, unpin, reload, close).',
    ],
    en: [
      'WhatsApp, Google Messages and Discord in Zenith: the ⌃ arrow in the bottom bar opens the apps drawer, and a click opens the app above the bar.',
      'Right-click "Pin to the bar" or drag an app to the bar to keep its icon next to the arrow, with its unread messages.',
      '"whatsapp", "messages" and "discord" commands (pin, unpin, reload, close).',
    ],
  },
  {
    version: '0.1.56',
    notes: [
      'Chaque favori a le logo de son site, dans la popup des favoris et dans « fav ».',
      '« 3 t » (avec une espace) ouvre aussi le lien 3 dans un nouvel onglet, et « 3t » marche sur les liens dont le texte ou l\'image est cliquable ; un bouton sans adresse le dit au lieu de cliquer dans la page.',
      'Ctrl+Tab et Ctrl+Maj+Tab répondent tout de suite après un Ctrl+clic, sans recliquer dans la page.',
    ],
    en: [
      'Each bookmark shows its site\'s logo, in the bookmarks popup and in "fav".',
      '"3 t" (with a space) also opens link 3 in a new tab, and "3t" works on links whose text or image is clickable; a button with no address says so instead of clicking in the page.',
      'Ctrl+Tab and Ctrl+Shift+Tab respond right away after a Ctrl+click, without clicking in the page again.',
    ],
  },
  {
    version: '0.1.55',
    notes: [
      'Netflix, Disney+, Prime Video et les autres vidéos protégées se lisent : Zenith passe à l\'Electron de castLabs, qui inclut Widevine (téléchargé au premier lancement).',
      '« update » suit désormais les versions d\'Electron publiées par castLabs quand l\'appli tourne depuis le code.',
    ],
    en: [
      'Netflix, Disney+, Prime Video and other protected videos now play: Zenith moves to castLabs\' Electron, which includes Widevine (downloaded on first launch).',
      '"update" now follows the Electron versions published by castLabs when the app runs from source.',
    ],
  },
  {
    version: '0.1.53',
    notes: [
      'Les réglages ont un volet de pages à gauche : Général, puis une page par commande (ia, nadir, alias, extensions, autorisations, mises à jour) où tout se change directement.',
      'Une couleur de thème au choix avec un sélecteur dans les réglages, ou « theme #3fa7ff ».',
      'Les pastilles des extensions suivent l\'extension comme dans Chrome : logo qui change, nombre de pubs bloquées…',
      'Ctrl+Tab marche de nouveau après un Ctrl+clic, un « Ouvrir dans un nouvel onglet » ou un autre Ctrl+Tab, et Ctrl+R répond ensuite.',
      'Échap ferme la recherche Ctrl+F, même quand le curseur n\'est plus dans sa barre.',
      'Ctrl+Maj+C ouvre les DevTools en mode sélection : un clic sur la page montre l\'élément dans le HTML.',
      'Avec Tab, la proposition choisie est surlignée de la couleur du thème.',
      'L\'icône des réglages est plus lisible.',
    ],
    en: [
      'Settings have a page list on the left: General, then one page per command (ia, nadir, aliases, extensions, permissions, updates) where everything can be changed directly.',
      'Any theme color you like with a picker in settings, or "theme #3fa7ff".',
      'Extension badges follow the extension as in Chrome: changing logo, number of blocked ads…',
      'Ctrl+Tab works again after a Ctrl+click, an "Open in new tab" or another Ctrl+Tab, and Ctrl+R answers afterwards.',
      'Esc closes the Ctrl+F search, even when the cursor is no longer in its bar.',
      'Ctrl+Shift+C opens DevTools in pick mode: a click on the page shows the element in the HTML.',
      'With Tab, the chosen suggestion is highlighted in the theme color.',
      'The settings icon is easier to read.',
    ],
  },
  {
    version: '0.1.52',
    notes: [
      'Un bouton ⚙ remplace le bouton du thème : il ouvre la page des réglages (mode nuit/jour, couleur, langue, moteur, mises à jour, accélération matérielle…). « settings » l\'ouvre aussi.',
      '« gpu on » ou « gpu off » active ou coupe l\'accélération matérielle ; Zenith propose de se relancer.',
      'Le terminal propose en gris la suite de ce que tu tapes, tirée de tes commandes, alias, favoris et pages visitées : → l\'accepte.',
      'Tab, appuyé encore, passe d\'une proposition à l\'autre comme dans un terminal (Maj+Tab en arrière).',
      'Les pastilles des extensions montrent leur logo au lieu du numéro et du nom.',
      'Ctrl+Entrée : la commande et sa réponse s\'affichent dans le terminal du nouvel onglet.',
      'Une fenêtre glissée par un onglet et lâchée tout en haut de l\'écran passe en plein écran.',
    ],
    en: [
      'A ⚙ button replaces the theme button: it opens the settings page (night/day mode, color, language, engine, updates, hardware acceleration…). "settings" opens it too.',
      '"gpu on" or "gpu off" turns hardware acceleration on or off; Zenith offers to restart.',
      'The terminal suggests in grey how to finish what you type, from your commands, aliases, bookmarks and visited pages: → accepts it.',
      'Pressing Tab again goes from one suggestion to the next, as in a terminal (Shift+Tab backwards).',
      'Extension badges show their logo instead of their number and name.',
      'Ctrl+Enter: the command and its answer show in the new tab\'s terminal.',
      'A window dragged by a tab and dropped at the very top of the screen is maximized.',
    ],
  },
  {
    version: '0.1.51',
    notes: [
      'La barre d\'adresse lance une recherche quand ce qui est tapé n\'est pas une adresse, au lieu d\'ouvrir « https://… ». « go » fait pareil.',
      'Taper le nom d\'un favori dans le terminal l\'ouvre, et Tab complète les noms des favoris.',
      'Un lien qui ouvre un nouvel onglet juste pour télécharger un fichier ferme cet onglet vide : le téléchargement continue et l\'on revient à la page d\'où vient le lien.',
    ],
    en: [
      'The address bar runs a search when what you type is not an address, instead of opening "https://…". "go" does the same.',
      'Typing a bookmark\'s name in the terminal opens it, and Tab completes bookmark names.',
      'A link that opens a new tab only to download a file closes that empty tab: the download goes on and you are back on the page the link came from.',
    ],
  },
  {
    version: '0.1.50',
    notes: [
      'Zenith ne vide plus le stockage d\'une extension parce qu\'il dépasse 512 Mo : des extensions comme Elasticvue en ont besoin.',
      'La vraie cause des plantages avec uBlock Origin est corrigée : à chaque démarrage, uBlock recopiait tout son stockage dans une même entrée, qui avait fini par dépasser 1 Go. Cette entrée est vidée et ne grossit plus.',
    ],
    en: [
      'Zenith no longer clears an extension\'s storage because it is over 512 MB: extensions such as Elasticvue need it.',
      'The real cause of the crashes with uBlock Origin is fixed: on every start, uBlock copied its whole storage into a single entry, which had grown past 1 GB. That entry is cleared and no longer grows.',
    ],
  },
  {
    version: '0.1.49',
    notes: [
      'Les discussions avec Nadir sont enregistrées et restent après un redémarrage : le bouton ☰ de la discussion les liste pour en rouvrir, renommer, épingler ou supprimer une. « nadir discussions » les liste aussi dans le terminal. Rien n\'est enregistré de la navigation privée.',
      'Ctrl+Tab et Ctrl+Maj+Tab changent d\'onglet même quand le site ouvert garde la touche Tab pour lui.',
    ],
    en: [
      'Conversations with Nadir are saved and stay after a restart: the chat\'s ☰ button lists them to reopen, rename, pin or delete one. “nadir chats” also lists them in the terminal. Nothing from private browsing is saved.',
      'Ctrl+Tab and Ctrl+Shift+Tab switch tabs even when the open site keeps the Tab key for itself.',
    ],
  },
  {
    version: '0.1.48',
    notes: [
      'Au lancement, Zenith vide le stockage d\'une extension qui dépasse 512 Mo : celui de uBlock Origin avait tant grossi que Zenith plantait dès son démarrage. uBlock retélécharge ses listes de filtres. La taille de chaque stockage est notée dans zenith.log.',
    ],
    en: [
      'At launch, Zenith clears an extension\'s storage when it is over 512 MB: uBlock Origin\'s had grown so much that Zenith crashed as soon as it started. uBlock downloads its filter lists again. The size of each storage is written to zenith.log.',
    ],
  },
  {
    version: '0.1.47',
    notes: [
      'Pendant que Nadir répond, sa popup ne met plus à jour que le message en cours : avec un outil d\'accessibilité de Windows actif, Zenith pouvait saturer sa mémoire et planter.',
    ],
    en: [
      'While Nadir answers, its popup only updates the message being written: with a Windows accessibility tool running, Zenith could run out of memory and crash.',
    ],
  },
  {
    version: '0.1.46',
    notes: [
      'La relecture automatique des modifications ne signale plus que les vrais problèmes, pour des corrections plus rapides.',
    ],
    en: [
      'The automatic review of changes now only reports real problems, for faster fixes.',
    ],
  },
  {
    version: '0.1.45',
    notes: [
      'Nadir, un assistant IA qui tourne sur ton ordinateur, sans Ollama ni clé : l\'étoile ✦ en bas à droite, Ctrl+Maj+A ou « nadir <question> ».',
      'Nadir répond sur les fonctionnalités de Zenith et sur la page ouverte, et agit tout seul dans le navigateur : ouvrir un site, changer d\'onglet, cliquer, remplir un champ. Il demande d\'abord pour ce qui efface, paie ou envoie.',
      'Trois niveaux (léger 1 Go, normal 2,3 Go, fort 4,7 Go) dans la discussion ou avec « nadir niveau » : chaque modèle est téléchargé une seule fois, à son premier usage.',
      'Le modèle n\'est chargé qu\'au premier message et quitte la mémoire après 5 minutes sans message, ou tout de suite avec « nadir stop ».',
      'Sécurité : un lien glissé sur la fenêtre de Zenith ne peut plus y charger un site, les extensions n\'ont accès qu\'aux API qu\'elles déclarent, et Zenith demande avant qu\'une extension ouvre un fichier téléchargé.',
      'Sécurité : les numéros de « clicks » et le mode tty ne peuvent plus être faussés par la page, une configuration importée est vérifiée, et en navigation privée « toujours » ou « jamais » n\'est plus retenu après la session.',
      'Les pages .html ouvertes depuis l\'explorateur s\'ouvrent dans Zenith (relance « default » sur Windows pour en profiter).',
    ],
    en: [
      'Nadir, an AI assistant that runs on your computer, without Ollama or a key: the ✦ star at the bottom right, Ctrl+Shift+A or “nadir <question>”.',
      'Nadir answers about Zenith\'s features and the open page, and acts in the browser by itself: open a site, switch tabs, click, fill in a field. It asks first for anything that deletes, pays or sends.',
      'Three levels (light 1 GB, normal 2.3 GB, strong 4.7 GB) in the chat or with “nadir level”: each model is downloaded only once, the first time it is used.',
      'The model is only loaded with the first message and leaves memory after 5 minutes without a message, or right away with “nadir stop”.',
      'Security: a link dropped on the Zenith window can no longer load a site into it, extensions only reach the APIs they declare, and Zenith asks before an extension opens a downloaded file.',
      'Security: the page can no longer tamper with “clicks” numbers or tty mode, an imported configuration is checked, and in private browsing “always” or “never” is no longer kept after the session.',
      '.html pages opened from the file explorer open in Zenith (run “default” again on Windows to get it).',
    ],
  },
  {
    version: '0.1.44',
    notes: [
      'Chaque modification de Zenith est désormais relue automatiquement avant d\'être publiée, pour éviter les bugs et les régressions.',
    ],
    en: [
      'Every change to Zenith is now reviewed automatically before release, to catch bugs and regressions.',
    ],
  },
  {
    version: '0.1.42',
    notes: [
      'Moteur Chromium mis à jour (Electron 44.10.0) avec les derniers correctifs de sécurité.',
    ],
    en: [
      'Chromium engine updated (Electron 44.10.0) with the latest security fixes.',
    ],
  },
  {
    version: '0.1.41',
    notes: [
      'Zenith ne plante plus une minute après le lancement quand uBlock Origin met à jour ses listes de filtres.',
      'Ouvrir Zenith alors qu\'il est déjà ouvert ne fait plus croire, au lancement suivant, que la fenêtre ouverte avait planté.',
      'L\'arrêt ou le redémarrage de Windows ferme Zenith proprement : favoris, historique et onglets sont enregistrés.',
    ],
    en: [
      'Zenith no longer crashes a minute after launch when uBlock Origin updates its filter lists.',
      'Opening Zenith while it is already open no longer makes the next launch think the open window had crashed.',
      'Shutting down or restarting Windows now closes Zenith cleanly: favorites, history and tabs are saved.',
    ],
  },
  {
    version: '0.1.40',
    notes: [
      'Glisser le seul onglet d\'une fenêtre la déplace tout de suite, dans tous les sens. Au-dessus de la barre d\'onglets d\'une autre fenêtre, celle-ci montre où l\'onglet entrera ; lâché, il s\'y pose avec une petite animation.',
      'Favoris : ☆ dans la barre d\'adresse ajoute la page (★ l\'en retire), et un clic droit dans la popup copie le lien, modifie le favori ou le supprime. Les dossiers ouverts se referment quand la popup se ferme.',
      'Raccourcis : Ctrl+H ouvre l\'historique, Ctrl+J les téléchargements, Ctrl+K le terminal, et Ctrl+² (la touche sous Échap) cache le terminal.',
      'Le bouton de téléchargement s\'anime quand un téléchargement commence, et un liseré vert fait son tour à mesure que le dernier avance.',
      'Un téléchargement qui démarre s\'affiche dans une petite popup au-dessus du bouton ↓ ; un clic ailleurs la ferme.',
      'Onglets : un onglet sans icône affiche celle de Zenith, et un clic sur ses bords le sélectionne aussi.',
      'Clic droit sur un lien d\'un écran (accueil, favoris, historique, recherche, tty) : l\'ouvrir dans un nouvel onglet ou copier son adresse.',
    ],
    en: [
      'Dragging the only tab of a window moves the window right away, in any direction. Over another window\'s tab bar, that bar shows where the tab will go; dropped, it lands with a small animation.',
      'Favorites: ☆ in the address bar adds the page (★ removes it), and right-click in the popup copies the link, edits the favorite or deletes it. Open folders close again when the popup closes.',
      'Shortcuts: Ctrl+H opens history, Ctrl+J downloads, Ctrl+K the terminal, and Ctrl+` (the key below Esc) hides the terminal.',
      'The download button animates when a download starts, and a green line runs around it as the latest one progresses.',
      'A download that starts shows in a small popup above the ↓ button; a click elsewhere closes it.',
      'Tabs: a tab without an icon shows Zenith\'s, and clicking its edges selects it too.',
      'Right-click on a link in a screen (home, favorites, history, search, tty): open it in a new tab or copy its address.',
    ],
  },
  {
    version: '0.1.39',
    notes: [
      'Plusieurs fenêtres : un onglet tiré vers le bas part dans sa propre fenêtre, qui suit la souris ; lâché sur la barre d\'onglets d\'une autre fenêtre, il y entre, et une fenêtre sans onglet se ferme.',
      'Mode mobile (Ctrl+Alt+M) : les pages se croient sur un téléphone (iPhone, Pixel, Galaxy, iPad Mini ou une résolution à soi, qu\'on peut enregistrer) et s\'affichent à sa taille.',
      'Les onglets ont tous la même largeur, et ne rétrécissent que quand il y en a trop.',
      'Un clic n\'importe où dans le terminal place le curseur dans la ligne de commande.',
    ],
    en: [
      'Several windows: a tab dragged down leaves for its own window, which follows the mouse; dropped on another window\'s tab bar, it joins it, and a window left without tabs closes.',
      'Mobile mode (Ctrl+Alt+M): pages believe they run on a phone (iPhone, Pixel, Galaxy, iPad Mini or a resolution of your own, which can be saved) and show at its size.',
      'Tabs all have the same width, and only shrink when there are too many.',
      'A click anywhere in the terminal puts the cursor in the command line.',
    ],
  },
  {
    version: '0.1.38',
    notes: [
      'Les boutons précédent / suivant de la souris font comme `back` et `fwd`, y compris pour revenir à un écran de résultats ou de l\'IA.',
      'Les flèches de la barre d\'onglets reviennent à la page précédente ou suivante au lieu de changer d\'onglet.',
      'Après une commande, le focus reste dans le terminal même si la page met du temps à charger (sauf la discussion avec l\'IA).',
      'Un téléchargement en cours peut être annulé (✕ ou `dl cancel n`), et un téléchargement fini retiré de la liste sans supprimer le fichier (✕ ou `dl rm n`).',
      'En split, un onglet se glisse dans la barre de l\'autre écran, et fermer ou déplacer le dernier onglet d\'un écran termine le split.',
    ],
    en: [
      'The mouse back / forward buttons work like `back` and `fwd`, including going back to a results or AI screen.',
      'The tab bar arrows go to the previous or next page instead of switching tabs.',
      'After a command, focus stays in the terminal even if the page is slow to load (except in the AI conversation).',
      'A download in progress can be cancelled (✕ or `dl cancel n`), and a finished download removed from the list without deleting the file (✕ or `dl rm n`).',
      'In split, a tab can be dragged onto the other pane\'s bar, and closing or moving the last tab of a pane ends the split.',
    ],
  },
  {
    version: '0.1.37',
    notes: [
      'L\'installateur Windows peut être signé avec un certificat de signature de code, une étape vers la publication sur le Microsoft Store.',
    ],
    en: [
      'The Windows installer can be signed with a code signing certificate, a step towards publishing on the Microsoft Store.',
    ],
  },
  {
    version: '0.1.36',
    notes: [
      'L\'icône du site passe à droite du numéro de l\'onglet.',
      'L\'onglet affiché garde toujours sa taille normale ; seuls les autres rétrécissent.',
      'Un onglet rétréci au plus petit n\'affiche plus que l\'icône de son site, sans le titre.',
    ],
    en: [
      'The site icon moves to the right of the tab number.',
      'The tab shown always keeps its normal size; only the others shrink.',
      'A tab shrunk to its smallest shows only its site icon, without the title.',
    ],
  },
  {
    version: '0.1.35',
    notes: [
      'Les onglets affichent l\'icône de leur site, et celui affiché est souligné en orange (la couleur d\'accent).',
      'Quand il y a trop d\'onglets, ils rétrécissent jusqu\'au tiers de leur largeur avant que la barre défile.',
      'Un lien ouvert en Ctrl+clic s\'ouvre juste à côté de l\'onglet d\'où il vient, dans l\'ordre des clics.',
    ],
    en: [
      'Tabs show their site\'s icon, and the one shown is underlined in orange (the accent color).',
      'When there are too many tabs, they shrink down to a third of their width before the bar scrolls.',
      'A link opened with Ctrl+click opens right next to the tab it came from, in click order.',
    ],
  },
  {
    version: '0.1.34',
    notes: [
      'Installer ou désinstaller une extension depuis le Chrome Web Store ouvre une fenêtre aux couleurs de Zenith (accent, mode nuit ou jour, navigation privée), avec la liste de ce que l\'extension pourra faire.',
    ],
    en: [
      'Installing or uninstalling an extension from the Chrome Web Store opens a window in Zenith\'s colors (accent, night or day mode, private browsing), listing what the extension will be able to do.',
    ],
  },
  {
    version: '0.1.33',
    notes: [
      'Le code de Zenith est rangé en dossiers par fonctionnalité (onglets, split, terminal, extensions, mises à jour…). Rien ne change à l\'usage.',
    ],
    en: [
      'Zenith\'s code is now organized in folders by feature (tabs, split, terminal, extensions, updates…). Nothing changes in use.',
    ],
  },
  {
    version: '0.1.32',
    notes: [
      'Les captures d\'écran du README montrent le nouveau visuel de Zenith (logo, barre d\'adresse, barre d\'état).',
    ],
    en: [
      'The README screenshots show Zenith\'s new look (logo, address bar, status bar).',
    ],
  },
  {
    version: '0.1.30',
    notes: [
      'Le README indique le nom complet de l\'auteur de Zenith.',
    ],
    en: [
      'The README shows the full name of Zenith\'s author.',
    ],
  },
  {
    version: '0.1.29',
    notes: [
      'Si l\'interface (onglets, terminal) se bloque ou s\'arrête, elle se relance toute seule au bout de quelques secondes, sans fermer tes pages. Ses erreurs, ses blocages et les arrêts anormaux de Zenith sont notés dans zenith.log, avec un rapport de plantage local (jamais envoyé) dans le dossier Crashpad.',
      'Les extensions installées avant le renommage du dossier (« Extension directory not found » avec dev-brows dans le chemin) se rechargent depuis le dossier Zenith.',
    ],
    en: [
      'If the interface (tabs, terminal) freezes or stops, it restarts by itself after a few seconds without closing your pages. Its errors, freezes and abnormal Zenith shutdowns are written to zenith.log, with a local crash report (never sent) in the Crashpad folder.',
      'Extensions installed before the folder rename ("Extension directory not found" with dev-brows in the path) load again from the Zenith folder.',
    ],
  },
  {
    version: '0.1.28',
    notes: [
      'Les dossiers de Zenith ne s\'appellent plus dev-brows : tes données passent dans AppData\\Roaming\\Zenith au premier lancement, et l\'appli s\'installe dans AppData\\Local\\Programs\\Zenith (l\'ancien dossier est retiré).',
    ],
    en: [
      'Zenith folders are no longer named dev-brows: your data moves to AppData\\Roaming\\Zenith on first launch, and the app installs to AppData\\Local\\Programs\\Zenith (the old folder is removed).',
    ],
  },
  {
    version: '0.1.27',
    notes: [
      'La barre d\'adresse a une largeur fixe, deux fois celle qu\'elle avait sur l\'accueil ; elle n\'affiche toujours que le site, l\'adresse complète au clic.',
      'Ctrl+F marche partout : sur l\'historique, les favoris, l\'aide et les autres écrans, les résultats sont surlignés.',
      'Glisser un onglet : le contour animé revient, plus lent, en plus de la place qui s\'ouvre ; on peut aussi le poser tout au bout à droite.',
      'L\'installateur Windows affiche le détail de l\'installation dès le début (vérification, fichiers, réglages, raccourcis) et attend qu\'on clique sur Suivant.',
      'L\'installateur inscrit Zenith comme navigateur : il apparaît dans les applications par défaut de Windows et dans « Ouvrir avec » quand une autre appli ouvre un lien, sans passer par « default ».',
    ],
    en: [
      'The address box has a fixed width, twice what it had on the home screen; it still only shows the site, with the full address on click.',
      'Ctrl+F works everywhere: on history, bookmarks, help and the other screens, matches are highlighted.',
      'Dragging a tab: the animated outline is back, slower, along with the opening spot; a tab can also be dropped at the far right.',
      'The Windows installer shows the installation details from the start (check, files, settings, shortcuts) and waits for a click on Next.',
      'The installer registers Zenith as a browser: it shows up in Windows default apps and in “Open with” when another app opens a link, without running “default”.',
    ],
  },
  {
    version: '0.1.26',
    notes: [
      'Les flèches ‹ › qui changent d\'onglet sont au bout de la barre, à côté du bouton recharger de l\'adresse.',
    ],
    en: [
      'The ‹ › arrows that switch tabs sit at the end of the bar, next to the address reload button.',
    ],
  },
  {
    version: '0.1.25',
    notes: [
      'En split, chaque écran a ses propres onglets : la barre d\'onglets se divise comme le terminal, avec un + et des flèches de chaque côté. Ctrl+Tab ne passe que par les onglets de l\'écran actif.',
      'Les flèches ‹ › sont dans un petit cadre à droite du + et passent à l\'onglet précédent ou suivant.',
      'Glisser un onglet écarte doucement ses voisins pour montrer la place où il sera posé, puis il y glisse.',
      'Ctrl+Tab, Ctrl+Maj+Tab et les autres raccourcis marchent aussi quand le curseur est dans le terminal.',
      'L\'installateur Windows affiche de nouveau le détail de l\'installation (dossier, langue, mises à jour, raccourcis).',
      'La barre d\'adresse n\'affiche que le site (easyrea.atlassian.net) ; elle prend la largeur du site, au plus deux fois celle de l\'accueil. Un clic montre l\'adresse complète, et le bouton copier copie toujours le lien entier.',
    ],
    en: [
      'In split, each pane has its own tabs: the tab bar splits like the terminal, with a + and arrows on each side. Ctrl+Tab only goes through the active pane\'s tabs.',
      'The ‹ › arrows sit in a small box right of + and go to the previous or next tab.',
      'Dragging a tab gently slides its neighbours apart to show where it will land, then it slides into place.',
      'Ctrl+Tab, Ctrl+Shift+Tab and the other shortcuts also work while the cursor is in the terminal.',
      'The Windows installer shows the installation details again (folder, language, updates, shortcuts).',
      'The address box only shows the site (easyrea.atlassian.net); it takes the site\'s width, at most twice its width on the home screen. Click it to see the full address, and the copy button still copies the whole link.',
    ],
  },
  {
    version: '0.1.24',
    notes: [
      'dev-brows s\'appelle maintenant Zenith, avec un nouveau logo : le soleil orange sur fond noir. Tes données (favoris, historique, extensions) restent les mêmes ; le journal devient zenith.log.',
      'Ctrl+L vide le terminal, Ctrl+H y place le curseur. Ctrl+J qui rouvre le terminal y met aussi le curseur.',
      'La ligne de commande passe à la ligne quand elle est longue, et Ctrl+C annule la saisie en cours.',
      '« clicks » (ancien « links ») numérote aussi les champs de saisie : leur numéro y place le curseur.',
      'En split, chaque écran a son terminal juste en dessous, et Ctrl+Maj+N ne passe en navigation privée que l\'écran actif.',
      'Ctrl+F ouvre une petite barre de recherche en haut à droite de la page : Entrée va au premier résultat puis au suivant, ↓ ↑ pour avancer ou reculer, avec le compte (1/42).',
      'Chaque page en remplace une autre : ouvrir un résultat de recherche ne montre plus l\'ancienne page pendant le chargement, et « back » repasse par les résultats.',
      'Avec « ia », on peut continuer la discussion : une ligne « > » sous la réponse attend la suite, curseur déjà placé. L\'invite affiche simplement le nom de l\'IA.',
      'Clic droit sur + : les onglets fermés récemment ; Ctrl+Maj+T rouvre le dernier. « popback » rouvre les onglets de la dernière fois.',
      'Ctrl+clic sur un lien l\'ouvre dans un nouvel onglet sans quitter celui où tu es.',
      'Barre des onglets : l\'onglet choisi reste visible, un vrai anneau de chargement, des flèches quand les onglets débordent, un onglet glissé ne bouge que de gauche à droite avec un curseur à l\'endroit où il sera posé.',
      'L\'adresse prend la largeur de son texte, avec un bouton recharger collé à gauche et un nouveau logo pour copier.',
      'Ctrl+Maj+R (ou « reload hard ») recharge sans le cache.',
      '« default » fait de Zenith le navigateur par défaut ; un lien ouvert depuis une autre appli arrive dans un nouvel onglet.',
      '« config export » et « config import » enregistrent et rechargent tes réglages, favoris et extensions, pour passer d\'un ordinateur à l\'autre.',
      'La fenêtre se rouvre à sa place, sur l\'écran où tu l\'avais laissée, même après l\'avoir réduite.',
      'Le player du son disparaît quand plus aucun onglet ne joue.',
      'Le bouton « dossier » d\'un téléchargement ouvre toujours le dossier, même pendant le téléchargement.',
      'L\'installateur Windows montre le détail de ce qu\'il fait.',
      'Le bloqueur de pub de secours (« adblock ») est retiré : uBlock Origin s\'en occupe. L\'interface envoie moins de mises à jour et ses commandes internes ne répondent qu\'à elle.',
    ],
    en: [
      'dev-brows is now called Zenith, with a new logo: the orange sun on a black background. Your data (bookmarks, history, extensions) stays the same; the log becomes zenith.log.',
      'Ctrl+L clears the terminal, Ctrl+H puts the cursor in it. Ctrl+J bringing the terminal back also puts the cursor there.',
      'The command line wraps when it gets long, and Ctrl+C cancels what you are typing.',
      '“clicks” (formerly “links”) also numbers input fields: their number puts the cursor in them.',
      'In split view, each pane has its own terminal right below it, and Ctrl+Shift+N switches only the active pane to private browsing.',
      'Ctrl+F opens a small find bar at the top right of the page: Enter goes to the first result then the next, ↓ ↑ to move forward or back, with the count (1/42).',
      'Each page replaces the previous one: opening a search result no longer shows the old page while loading, and “back” goes through the results again.',
      'With “ia”, you can carry on the conversation: a “>” line under the answer waits for your reply, cursor already there. The prompt simply shows the AI name.',
      'Right-click on +: recently closed tabs; Ctrl+Shift+T reopens the last one. “popback” reopens the tabs from last time.',
      'Ctrl+click on a link opens it in a new tab without leaving the current one.',
      'Tab bar: the selected tab stays visible, a real loading ring, arrows when tabs overflow, a dragged tab only moves left and right with a cursor where it will land.',
      'The address takes the width of its text, with a reload button on its left and a new copy icon.',
      'Ctrl+Shift+R (or “reload hard”) reloads without the cache.',
      '“default” makes Zenith the default browser; a link opened from another app arrives in a new tab.',
      '“config export” and “config import” save and load your settings, bookmarks and extensions, to move from one computer to another.',
      'The window reopens where it was, on the screen where you left it, even after minimizing it.',
      'The sound player disappears when no tab is playing anymore.',
      'A download’s “folder” button always opens the folder, even while downloading.',
      'The Windows installer shows the details of what it does.',
      'The fallback ad blocker (“adblock”) is removed: uBlock Origin handles ads. The interface sends fewer updates and its internal commands only answer it.',
    ],
  },
  {
    version: '0.1.23',
    notes: [
      'Un journal, dev-brows.log dans le dossier de données, note chaque lancement, le chargement de chaque extension et les plantages.',
      'Si dev-brows plante pendant son démarrage, le lancement suivant désactive l\'extension en cause (ou toutes, si on ne sait pas laquelle) et le dit dans le terminal.',
      'Electron passe en 44.9.3 : les certificats intermédiaires eMudhra compromis ne sont plus acceptés.',
    ],
    en: [
      'A log, dev-brows.log in the data folder, records each launch, the loading of each extension and any crash.',
      'If dev-brows crashes while starting, the next launch disables the extension at fault (or all of them when it cannot tell which) and says so in the terminal.',
      'Electron is updated to 44.9.3: the compromised eMudhra intermediate certificates are no longer trusted.',
    ],
  },
  {
    version: '0.1.22',
    notes: [
      'Nouveau logo pour le bouton qui copie l\'adresse : deux feuilles, celle de devant avec un coin plié.',
      'Le bouton « Ajouter à Chrome » du Chrome Web Store marche, comme dans Brave : dev-brows demande confirmation puis installe l\'extension (« Supprimer de Chrome » la désinstalle). Si le store change et que ce bouton ne répond plus, un bouton « Ajouter à dev-brows » apparaît en bas à droite.',
      'Les extensions qui rangent leurs réglages dans chrome.storage.sync (SponsorBlock…) fonctionnent : ils sont gardés sur l\'ordinateur.',
      'Nouvelles API pour les extensions : capture de l\'onglet, historique, favoris, liste des extensions, recherche, connexion OAuth (identity), panneau latéral, téléchargements ; les autres (groupes d\'onglets, sessions…) répondent vide au lieu de planter.',
      'En glissant un onglet, le bord droit de l\'onglet de gauche et le bord gauche de celui de droite s\'allument : on voit exactement où il sera posé.',
    ],
    en: [
      'New icon for the copy-address button: two sheets, the front one with a folded corner.',
      'The Chrome Web Store “Add to Chrome” button works, as in Brave: dev-brows asks for confirmation, then installs the extension (“Remove from Chrome” uninstalls it). If the store changes and that button stops responding, an “Add to dev-brows” button appears at the bottom right.',
      'Extensions that keep their settings in chrome.storage.sync (SponsorBlock…) now work: the settings are kept on the computer.',
      'New extension APIs: tab capture, history, bookmarks, extension list, search, OAuth sign-in (identity), side panel, downloads; the others (tab groups, sessions…) answer empty instead of crashing.',
      'While dragging a tab, the right edge of the tab on the left and the left edge of the tab on the right light up, showing exactly where it will land.',
    ],
  },
  {
    version: '0.1.21',
    notes: [
      'Le player du son tient dans une seule carte : lecture/pause à gauche, le volume, son pourcentage (un clic coupe ou remet le son), puis ▴ pour le son de chaque onglet.',
    ],
    en: [
      'The sound player fits in a single card: play/pause on the left, the volume, its percentage (click to mute or unmute), then ▴ for each tab\'s sound.',
    ],
  },
  {
    version: '0.1.20',
    notes: [
      'En tapant dans l\'adresse, des pages de ton historique sont proposées : ↑/↓ pour choisir, clic ou Entrée pour y aller.',
      'L\'adresse est plus compacte et alignée à droite.',
      'Le bouton soleil/lune prend la place de l\'heure et a la même hauteur que les extensions épinglées.',
      'Le player du son a un bouton lecture/pause, un bouton muet et un curseur de volume avec son pourcentage.',
      'Une vidéo en plein écran prend toute la fenêtre : les onglets et la barre d\'état disparaissent.',
      'Dans la popup des favoris, un glisser-déposer les range : avant, après ou dans un dossier.',
      'Dashlane détecte à nouveau les champs de connexion : les extensions sont prévenues quand un onglet est affiché.',
    ],
    en: [
      'Typing in the address suggests pages from your history: ↑/↓ to pick, click or Enter to go.',
      'The address is more compact and right-aligned.',
      'The sun/moon button replaces the clock and matches the height of pinned extensions.',
      'The sound player has a play/pause button, a mute button and a volume slider with its percentage.',
      'A fullscreen video takes the whole window: tabs and the status bar disappear.',
      'In the bookmarks popup, drag and drop reorders them: before, after or into a folder.',
      'Dashlane detects login fields again: extensions are told when a tab is shown.',
    ],
  },
  {
    version: '0.1.19',
    notes: [
      'L\'adresse en haut se modifie à la main : Entrée pour y aller, Échap pour annuler.',
      'Un bouton copier à droite de l\'adresse la copie et affiche « copié ».',
      'Navigation privée avec Ctrl+Maj+N (ou « private ») : fond violet sombre, accent rouge, onglets à part, rien dans l\'historique, tout est effacé en sortant. Les extensions y fonctionnent.',
      'Ctrl+Entrée lance l\'adresse ou la recherche dans un nouvel onglet, depuis le terminal comme depuis la barre d\'adresse.',
    ],
    en: [
      'The address at the top can be edited by hand: Enter to go, Esc to cancel.',
      'A copy button right of the address copies it and shows “copied”.',
      'Private browsing with Ctrl+Shift+N (or “private”): dark purple background, red accent, separate tabs, nothing in history, everything wiped on exit. Extensions work there.',
      'Ctrl+Enter opens the address or search in a new tab, from the terminal and from the address bar.',
    ],
  },
  {
    version: '0.1.18',
    notes: [
      'Un onglet qui joue du son affiche un haut-parleur : un clic coupe ou remet son son.',
      'Pendant une musique ou une vidéo, un player remplace l\'heure : son curseur règle le volume du navigateur, un clic sur la barre de son ouvre le contrôle de chaque onglet (lecture/pause, muet, volume).',
      '« update » affiche un récapitulatif de ce qu\'apporte la mise à jour proposée.',
      'Un second clic sur la pastille d\'une extension ferme sa popup au lieu de la rouvrir.',
      'Les extensions ne s\'injectent plus dans l\'interface de dev-brows.',
      'Nouvelle icône pour le bouton des téléchargements.',
      'Une extension sans popup (Elasticvue…) réagit maintenant au clic sur sa pastille, par exemple en ouvrant sa page.',
      'Les onglets montent dans la barre de titre, noire, à côté des boutons de la fenêtre.',
      'Mode nuit par défaut et mode jour : le bouton soleil/lune à droite du son (ou « mode jour|nuit ») passe de l\'un à l\'autre.',
      'Bouton puzzle (ou Ctrl+Maj+E) : la popup des extensions, avec une ★ pour épingler celles qui restent dans la barre du bas.',
    ],
    en: [
      'A tab playing sound shows a speaker: click it to mute or unmute the tab.',
      'While music or a video plays, a player replaces the clock: its slider sets the browser volume, and a click on its sound bars opens per-tab controls (play/pause, mute, volume).',
      '“update” shows a recap of what the proposed update brings.',
      'A second click on an extension badge closes its popup instead of reopening it.',
      'Extensions no longer inject into dev-brows\'s own interface.',
      'New icon for the downloads button.',
      'An extension without a popup (Elasticvue…) now reacts to a click on its badge, for example by opening its page.',
      'Tabs move up into the black title bar, next to the window buttons.',
      'Night mode by default and a day mode: the sun/moon button right of the sound (or “mode jour|nuit”) switches between them.',
      'Puzzle button (or Ctrl+Shift+E): the extensions popup, with a ★ to pin the ones that stay in the bottom bar.',
    ],
  },
  {
    version: '0.1.17',
    notes: [
      'Bouton ↓ à droite des extensions (ou Ctrl+Maj+J) : les téléchargements en popup, avec une roue de progression, le poids, la vitesse et le temps restant.',
      'Bouton ★ favoris en bas à gauche (ou Ctrl+Maj+B) : tes favoris en popup, avec un filtre.',
      '« fav import » importe les favoris de Chrome, Edge, Brave, Vivaldi, Opera, Firefox ou d\'un export HTML.',
      'L\'accueil se met à jour tout de suite quand un favori est ajouté, déplacé ou supprimé.',
      '« ext log n » montre les erreurs d\'une extension (fond, popup, scripts dans les pages), pour comprendre pourquoi elle ne marche pas.',
    ],
    en: [
      '↓ button right of the extensions (or Ctrl+Shift+J): downloads in a popup, with a progress ring, size, speed and time left.',
      '★ bookmarks button at the bottom left (or Ctrl+Shift+B): your bookmarks in a popup, with a filter.',
      '“fav import” imports bookmarks from Chrome, Edge, Brave, Vivaldi, Opera, Firefox or an HTML export.',
      'The home screen updates right away when a bookmark is added, moved or removed.',
      '“ext log n” shows an extension\'s errors (background, popup, scripts in pages), to understand why it does not work.',
    ],
  },
  {
    version: '0.1.16',
    notes: [
      '« update -v » liste les versions publiées : choisis-en une pour lire ses notes et l\'installer (même une plus ancienne).',
      'Mode « tty » : la page en texte simple, comme dans un terminal, avec les liens en bleu soulignés et numérotés (tape le numéro ou clique).',
    ],
    en: [
      '“update -v” lists published versions: pick one to read its notes and install it (even an older one).',
      '“tty” mode: the page as plain text, like in a terminal, with links underlined in blue and numbered (type the number or click).',
    ],
  },
  {
    version: '0.1.15',
    notes: ['Rien de nouveau dans l\'appli : le README retrouve sa partie installation et ne décrit plus la publication des versions.'],
    en: ['Nothing new in the app: the README has its install section back and no longer describes publishing versions.'],
  },
  {
    version: '0.1.14',
    notes: ['Rien de nouveau dans l\'appli : le dépôt ne parle plus d\'installation ni de signature SignPath.'],
    en: ['Nothing new in the app: the repository no longer covers installing or SignPath signing.'],
  },
  {
    version: '0.1.13',
    notes: [
      'Option anglais : commande « lang en », et choix de la langue dans l\'installateur Windows.',
      'L\'installateur Windows peut être signé (SignPath), pour que le Contrôle intelligent des applications de Windows 11 ne le bloque plus.',
      '« update auto off » coupe la vérification automatique des mises à jour au lancement (aussi proposé dans l\'installateur Windows).',
    ],
    en: [
      'English option: “lang en” command, and language choice in the Windows installer.',
      'The Windows installer can be signed (SignPath), so that Windows 11 Smart App Control no longer blocks it.',
      '“update auto off” turns off the automatic update check at launch (also offered in the Windows installer).',
    ],
  },
  {
    version: '0.1.12',
    notes: [
      'Les mises à jour sont vérifiées à chaque lancement (et plus une fois par jour).',
      'Les extensions du Chrome Web Store et uBlock Origin se mettent à jour toutes seules au lancement.',
      'Clés de sécurité (YubiKey) : quand la clé garde plusieurs comptes pour un site, le terminal demande lequel utiliser (avant, la connexion était annulée).',
    ],
    en: [
      'Updates are checked at every launch (no longer once a day).',
      'Chrome Web Store extensions and uBlock Origin update themselves at launch.',
      'Security keys (YubiKey): when the key holds several accounts for a site, the terminal asks which one to use (sign-in used to be cancelled).',
    ],
  },
  {
    version: '0.1.11',
    notes: [
      'uBlock Origin est préinstallé et fonctionne : il bloque les pubs et sa popup s\'ouvre (Alt+1 ou clic sur sa pastille).',
      'Le bloqueur intégré devient un secours, éteint par défaut (« adblock on »).',
      'Clic droit sur une image : « Enregistrer l\'image » ; aussi pour les liens, vidéos et sons.',
      'Ces notes de mise à jour en bas de l\'écran d\'accueil.',
    ],
    en: [
      'uBlock Origin comes preinstalled and works: it blocks ads and its popup opens (Alt+1 or click its badge).',
      'The built-in blocker becomes a fallback, off by default (“adblock on”).',
      'Right-click on an image: “Save image”; also for links, videos and sounds.',
      'These release notes at the bottom of the home screen.',
    ],
  },
  {
    version: '0.1.10',
    notes: ['« fullscreen » ou F11 : plein écran.'],
    en: ['“fullscreen” or F11: full screen.'],
  },
  {
    version: '0.1.9',
    notes: ['« find » trouve les résultats dès la première recherche.'],
    en: ['“find” finds results on the first search.'],
  },
  {
    version: '0.1.8',
    notes: [
      'Le clavier reste dans le terminal après une commande.',
      'Le bouton + ouvre un onglet ; un clic sur l\'adresse la copie.',
      'Le zoom s\'affiche dans la barre d\'état ; barre ⇱ ✕ au-dessus des DevTools.',
    ],
    en: [
      'The keyboard stays in the terminal after a command.',
      'The + button opens a tab; clicking the address copies it.',
      'Zoom is shown in the status bar; ⇱ ✕ bar above DevTools.',
    ],
  },
];

// Entrées d'une appli : app 'pc' ou 'android' ; une entrée sans app vaut pour les deux.
const of = (app) => CHANGELOG.filter((x) => !x.app || x.app === app);

// Notes de la version donnée (ou de la plus récente connue), dans la langue demandée.
function notesFor(version, lang = 'fr', app = 'pc') {
  const list = of(app);
  const e = list.find((x) => x.version === version) || list[0];
  return { version: e.version, notes: lang === 'en' && e.en ? e.en : e.notes };
}

// Notes d'une version précise, ou null si cette version n'est pas dans le journal.
function exactNotes(version, lang = 'fr', app = 'pc') {
  const e = of(app).find((x) => x.version === version);
  return e ? (lang === 'en' && e.en ? e.en : e.notes) : null;
}

// Notes d'une Release GitHub (texte Markdown) : la section « Français » ou « English » si
// elle existe, sinon toutes les puces ; « … by @x in https://… » est retiré.
function releaseNotes(body, lang = 'fr') {
  const text = String(body || '').replace(/\r/g, '');
  const sections = text.split(/^#+\s*/m);
  const title = lang === 'en' ? /^english\b/i : /^fran[cç]ais\b/i;
  const own = sections.find((part) => title.test(part));
  return (own || text)
    .split('\n')
    .filter((l) => /^\s*[-*]\s+/.test(l))
    .map((l) => l.replace(/^\s*[-*]\s+/, '').replace(/\s+by @\S+ in https?:\/\/\S+$/, '').trim())
    .filter(Boolean);
}

module.exports = { CHANGELOG, notesFor, exactNotes, releaseNotes };
