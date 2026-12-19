# Zenith

**English** · [Français](README.fr.md)

A Chromium-based browser that you drive like a terminal, on PC (Electron: Windows, macOS, Linux) and Android (Capacitor). Websites display normally and stay clickable with the mouse; a command bar floats at the bottom of the page for typing commands, searches or addresses.

![Home screen](docs/screenshots/home.png)

### On PC

| | |
| --- | --- |
| ![A site with the command bar](docs/screenshots/site.png) | ![clicks](docs/screenshots/clicks.png) |
| A site as in Chrome, the command bar floating over it | `clicks`: links, buttons and fields get a number; type it to click |
| ![tty](docs/screenshots/tty.png) | ![split](docs/screenshots/split.png) |
| `tty on`: the page as plain text, links numbered in blue | `split`: two panes side by side, each with its own address bar |
| ![Bookmarks](docs/screenshots/fav.png) | ![AI](docs/screenshots/ai.png) |
| `fav`: bookmarks popup above the bottom bar, with a filter | `ia`: pick the AI that answers `ia <question>` |
| ![Settings](docs/screenshots/settings.png) | ![Help](docs/screenshots/help.png) |
| `settings` (Ctrl+,): one page per command, with a search bar | `help`: every command and shortcut |

### On Android

| | | |
| --- | --- | --- |
| ![Android home](docs/screenshots/android-home.png) | ![Android menu](docs/screenshots/android-menu.png) | ![Android bookmarks](docs/screenshots/android-fav.png) |
| Home screen, search bar under the page | The ⋮ menu | `fav` in the terminal, which slides up from the bottom |

## Install

Installers are on the [Releases](https://github.com/Rycrem/Zenith-browser/releases/latest) page:

- Windows: `Zenith-Setup-x.y.z.exe`. The installer asks for the app's language (English or French) and, on its Privacy page, whether the app may check for updates on its own. The installer is not signed: Windows SmartScreen shows "Windows protected your PC": click "More info" › "Run anyway". Windows 11 Smart App Control blocks unsigned installers with no way around it.
- macOS: `.dmg` (`arm64` for Apple Silicon Macs, `x64` for Intel Macs). The app is not signed: on first launch, right-click the app › Open.
- Android: `Zenith-x.y.z.apk`, in the latest "Zenith Android" Release ([all Releases](https://github.com/Rycrem/Zenith-browser/releases)), open it on the phone (allow installing apps from the browser or file manager when Android asks).
- Linux: `.AppImage` (make it executable, then run it) or `.deb`.

**Uninstall:** on Windows, Settings › Apps › Installed apps › Zenith › Uninstall. On macOS, drag Zenith from Applications to the Trash. On Linux, delete the `.AppImage`, or `sudo apt remove zenith` for the `.deb`. Your data stays in the folder listed under "Data" until you delete it.

## Language

Zenith speaks English and French. `lang` shows the current language, `lang en` or `lang fr` switches it right away. The first time, the app uses the language picked in the Windows installer, or else the system language (French if the system is in French, English otherwise).

## Run from source

```bash
npm install
npm start
```

Logic tests (bookmarks, aliases, result parsing, extensions, translations): `npm test`. `npm run ublock` downloads uBlock Origin into `vendor/` so it is preinstalled at launch. `npm run dist` does that too, then builds the installer for the current OS into `dist/`.

## Code layout

- `pc/`: the Windows, macOS and Linux app (Electron): `pc/main` (main process), `pc/renderer` (interface), `pc/build` (installer).
- `mobile/`: the Android app (Capacitor): `mobile/src` (interface: pill, terminal, ⋮ menu, settings), `mobile/android` (tab pages, certificate, VPN, shortcuts).
- `commons/`: code shared by both: commands and help, translations, bookmarks, search result parsing, themes, VPN, changelog.

A new feature is made on PC and mobile at the same time; whatever can be shared goes in `commons/`. Each app has its own version: `package.json` for the PC, `mobile/package.json` for the APK, published in its own `android-vX.Y.Z` Release; only the one that changed is rebuilt and published.

Run the Android app from source (Node 24, Android Studio or the Android SDK):

```bash
cd mobile
npm install
npm run sync          # builds www/ and updates the Android project
npx cap run android   # on a connected phone or an emulator
```

`npm run preview` shows the interface in a browser (pages in `<iframe>`, without Android features).

## Commands

| Command | What it does |
| --- | --- |
| `brows <search>` | search, numbered results (DuckDuckGo by default) |
| `ia <question>` | short answer from the chosen AI (Claude with web search and numbered sources); the `>` line under the answer carries on the conversation |
| `ia`, `ia use <ai>`, `ia key <key>`, `ia logout`, `ia model [id]` | choose and connect the AI |
| `<n>` / `<n>t` | opens item n of the list on screen, `t` for a new tab |
| `go <url>` | opens an address (typing an address directly works too; anything that is not an address runs a search, as in the address bar) |
| `clicks` | numbers the page's links, buttons and input fields; a number clicks the link or button, or puts the cursor in the field; `3t` (or `3 t`) opens link 3 in a new tab |
| `tty [on\|off]` | shows pages as plain text, like a terminal: links are underlined in blue and numbered, type the number or click them (stays on while you browse) |
| `back`, `fwd`, `reload`, `reload hard`, `home` | navigation (`reload hard` reloads without the cache; `back` goes through the search results the page came from) |
| `unsafe` | on the "Your connection is not private" warning (site whose certificate is not trusted: company, self-signed, expired...), continue to the site anyway; the certificate is accepted for that site until Zenith is closed (same as "Advanced" then "Proceed to the site (unsafe)") |
| `tab`, `tab <n>`, `tab new [url…]`, `tab save <name>`, `close [n]` | tabs (`tab new` with several addresses opens a tab for each) |
| `popback` | reopens the tabs from last time (those open when Zenith was closed) |
| `pwa [n \| rm n]` | apps installed with the install button left of ☆ in the address bar (sites that allow it): each opens in its own window, from a Desktop / Start menu shortcut or `pwa n`; `pwa rm n` uninstalls |
| `ps` | lists Zenith's processes (tabs, extensions, apps, network, display…) with their memory; the PID matches Windows Task Manager |
| `split`, `split off [1\|2]`, `focus` | two panes side by side (the tab shown moves to the right, its neighbour shows on the left; `split <address or search>` opens it on the right in a new tab), close a pane (the other one by default, or the ✕ at the top of the pane), switch pane; each pane has its own terminal below it, and Ctrl+Shift+N makes only the active pane private |
| `fav [folder]` | bookmarks popup (or that folder's) above the bottom bar, with each site's logo |
| `add [folder/]name` | bookmarks the page, creating missing folders |
| `<bookmark name>` | opens that bookmark (its name alone, or its path `folder/name`); Tab completes bookmark names |
| `fav rm <path\|n>`, `fav mv <path> <dest>`, `fav rename <path> <name>`, `undo` | manage bookmarks |
| `fav import [chrome\|edge\|brave\|vivaldi\|opera\|firefox\|file\|<file>]` | imports bookmarks from another browser on this computer, or from an HTML export (`fav import file` opens a file picker); they land in a folder named after the browser, without duplicates |
| `hist [text]` | history, filterable |
| `clean`, `clean all` | clears history; `all` also clears cookies and cache (asks first) |
| `find [text]` | find in page; `find` alone (or Ctrl+F) opens the find bar at the top right: Enter goes to the first result then the next, ↓ ↑, the count (1/42), Esc closes |
| `ext`, `ext add <store link \| id \| folder>`, `ext on/off/rm <n>`, `ext alias <n> <name>`, `ext <n>`, `ext log <n>` | extensions (`ext log` shows an extension's errors and warnings since launch, to find out why it does not work) |
| `dl [n]` | downloads (saved straight to Downloads) |
| `dl cancel n` / `dl rm n` | stops download n (partial file deleted) / removes it from the list (the file stays) |
| `dl del n` | moves download n's file to the Recycle Bin and removes it from the list (also the red 🗑 button in the popup) |
| `alias name = command [; command…]`, `unalias name` | your own shortcuts, which can chain commands |
| `engine ddg\|google\|bing\|qwant`, `theme ambre\|vert\|cyan\|rose\|violet\|#rrggbb`, `lang [en\|fr]` | settings |
| `settings [page]` | settings page, with a page list on the left: General (night/day mode, follow the Windows theme, color with a picker for your own color, language, engine, hardware acceleration, default browser, backup), then one page per command that has settings: `keys` (sorted by category, each with its own page: `keys-tabs`, `keys-nav`…), `ia`, `alias`, `ext`, `perm`, `update`; a search bar at the top looks through every page; Ctrl+, opens them, Ctrl+PgDn / Ctrl+PgUp switches pages; also the ⚙ button at the far right of the status bar. Away from the home screen, settings open in a new tab |
| `vpn`, `vpn use <app>`, `vpn on`, `vpn path <path>` | VPN: `vpn use hotspot` picks Hotspot Shield (or `proton`, `nord`, `surfshark`, `express`, `mullvad`, `windscribe`, `wireguard`), `vpn on` opens its app so you can connect, `vpn` tells whether a VPN seems active; `vpn path` if the app isn't found; also in `settings vpn` |
| `gpu [on\|off]` | turns hardware acceleration on or off (Zenith offers to restart) |
| `keys [shortcut <keys\|off\|default>\|reset]` | change the keyboard shortcuts: `keys` lists them, `keys new-tab ctrl+shift+o` changes one, `off` removes it, `default` restores it, `keys reset` restores them all; also in `settings keys`, where you click a shortcut's field and press the keys |
| `preview [on\|off\|seconds]` | preview of the hovered tab (image of its page, title and address): on by default after 2 s of hovering; `off` turns it off, a number changes the delay (e.g. `preview 1.5`); also in `settings` |
| `lasttab [quit\|keep]` | closing the last tab closes the window, and Zenith if it is the last one (`quit`, default), or leaves a home tab (`keep`); also in `settings` |
| `config export [file]`, `config import [file]` | saves or loads your settings, bookmarks and extensions in a file, to move to another computer (without the AI keys) |
| `default` | makes Zenith the default browser (on Windows, registers it then opens the default apps page to pick it) |
| `perm`, `perm reset [site]` | permissions given to sites |
| `update`, `update install`, `update -v [version]`, `update electron`, `update auto [on\|off]` | updates (see below) |
| `whatsapp`, `messages`, `gmail`, `chat`, `discord` `[pin\|unpin\|reload\|zoom\|close]` | open or close the app above the bottom bar; `pin`/`unpin` pins it to the bar or removes it, `zoom +`, `zoom -`, `zoom 125` or `zoom reset` changes its zoom, `close` frees its memory (see [WhatsApp, Messages, Discord](#whatsapp-messages-gmail-chat-discord)) |
| `term auto on\|off`, `term delay 3\|5\|10` | the command bar floats over the page; after a command that changes the page it tucks itself away once the page has loaded (or after the delay), while a command that shows a result keeps it open. Its arrow tucks it away by hand, and the arrow on a thin bump of the bottom bar brings it back (Settings › Terminal) |
| `devtools [detach\|close]`, `term`, `fullscreen [on\|off]`, `quit` (or `exit`, `q`), `help`, `clear` | misc (DevTools: next to the page, in a window, or closed; also buttons in the status bar; `quit` closes the browser) |

Anything that is not a command, an alias or an address runs a search; an address (`example.com`, `localhost:3000`) opens directly. A command followed by words it does not expect ("home depot", "close friends") is a search too.

**Tab groups:** `tab save work` creates the alias `work`, which reopens all the open tabs. By hand: `alias work = tab new gmail.com github.com`, or with several commands separated by `;` (`alias morning = tab new weather.com ; split ; ia news`).

Yes/no questions answer yes when you press Enter (`(Y/n)`), except `clean all`, which deletes cookies and cache for good (`(y/N)`). Typing another command means no.

After a command, the keyboard stays in the terminal, even while a page loads; Esc or a click in the page hands it over.

Each tab has its own terminal; command history (↑ ↓) is shared by all of them. The command bar, a rounded pill floating at the bottom middle of the page, fits on one line: just the command, with a question on its right when one is waiting for an answer. A command's output is shown in a panel with rounded corners that slides up above the terminal, with the tab's previous commands; the cross at the top right, Esc or a click outside closes it. Once hidden (Ctrl+`), it only comes back with Ctrl+`, Ctrl+K, Ctrl+D, a new tab or a question waiting for an answer (site permission, security key).

## Shortcuts

All the shortcuts below (the defaults) can be changed in `settings keys` or with `keys`. The help (`help`) shows the current ones.

Ctrl+K terminal · Ctrl+H history · Ctrl+L clear the terminal · Ctrl+` (the key below Esc) hide/show the terminal · F11 fullscreen · Esc hand over to the page · Ctrl+T / Ctrl+W tabs · Ctrl+Tab / Ctrl+Shift+Tab next / previous tab (the active pane's in split), Ctrl+1…9 · Alt+←/→ · F5 · Ctrl+Shift+R reload without the cache · Ctrl+Shift+T reopen closed tab · Ctrl+F find bar (on a page as well as on history, bookmarks, help…; Esc closes it) · Ctrl+D bookmark · Ctrl+Shift+S split · F6 switch pane · F12 or right-click › Inspect for DevTools · Ctrl+Shift+C pick an element of the page and see it in the HTML · Alt+1…9 extension popup · Ctrl+Shift+B bookmarks popup · Ctrl+J downloads popup · Ctrl+Shift+E extensions popup · Ctrl+Alt+M mobile mode · Ctrl+Shift+N private browsing · Ctrl+, settings · Ctrl+PgDn / Ctrl+PgUp next / previous settings page (elsewhere, next / previous tab) · Ctrl+Enter run the command in a new tab · Ctrl+C cancel the input · ↑/↓ command history · Tab completion (Tab again: each suggestion in turn, highlighted in the theme color, Shift+Tab backwards) · → (or End) accepts the grey prediction, taken from command history, aliases, bookmarks and visited pages · Ctrl+Enter keeps the command and its answer in the new tab's terminal. A window dragged by a tab and dropped at the very top of the screen is maximized; at the very top, a translucent frame covers the screen to show it, like in Windows. Shortcuts also work while the cursor is in the terminal.

With the mouse: the address at the top right can be edited by hand (Enter to go, or to search for anything that is not an address; Esc to cancel, ↑/↓ to pick a page from history suggested as you type) the button to its left reloads the page (right-click: reload without the cache), the padlock right after it shows the site's certificate (red and open for an HTTP site or a rejected certificate; "Open in the system" opens it in the Windows viewer, "Copy (PEM)" copies it), ☆ adds it to favorites under its title (★ when it is already there, a click removes it) and the last button copies the address, + opens a tab (right-click: recently closed tabs), the zoom level shows in the status bar when it is not 100% (click it to go back to 100%), and the bar above DevTools detaches them (⇱) or closes them (✕); in their Network tab, right-clicking a request replays it ("Replay request (Replay XHR)") or opens "Edit and replay…" to change its method, address, headers or body before sending it again from the page. The bar between the two split panes can be dragged to change their width. Tabs, results, bookmarks and extension badges are clickable (Ctrl+click for a new tab). Top-level bookmarks sit on the left of the status bar, with their site's logo: a click opens the bookmark (Ctrl+click or middle-click: new tab), dragging reorders them (before, after or into a folder), a folder (with its ▴ arrow) opens its list above the bar on click or when the mouse rests on it, and its subfolders open the same way in a list docked to the side, and » the ones that don't fit, with “Manage favorites…” at the bottom; the magnifier, far left, searches all bookmarks. Ctrl+Shift+B or `fav` opens all your bookmarks in a popup with a filter (type, ↑/↓, Enter), where drag and drop reorders them (before, after or into a folder) and right-click opens the favorite in a new tab, copies the link, edits the favorite (name and address) or deletes it; open folders close again when the popup closes, and the download button (right of the extension badges) opens the downloads popup (its arrow dives when a download starts, and a green line runs around the button as the latest one progresses), with a progress ring, size, speed and time left for each download; A link that opens a new tab only to download a file closes that empty tab and goes back to the page it came from. ✕ cancels a download in progress (the partial file is deleted) or removes a finished one from the list (the file stays); the red trash button just before it moves a finished download's file to the Recycle Bin and removes it from the list. A finished download can be dragged out of the popup (or the `dl` screen) to the desktop, a folder or a site's upload field: the file is copied there. A tab playing sound shows a speaker: click it to mute the tab. While music or a video plays, a player appears: play/pause, a slider for the whole browser's volume, its percentage (click to mute or unmute), and ▴ opens a popup to control each tab (play/pause, mute, volume). A fullscreen video takes the whole window, without the tabs or the status bar. A second click on an extension badge closes its popup, and an extension without a popup gets the click itself. The puzzle button opens the extensions popup: ☆/★ pins an extension to the status bar (`ext pin n` does the same). The ⚙ button, on the right of the status bar, opens the settings page, where you switch between night mode (default) and day mode (`mode nuit|jour`), or follow the Windows light/dark theme (`mode systeme`, off by default); websites that follow the system theme follow it too. Tabs sit in the dark title bar, next to the window buttons, with their site's icon; the one shown is a rounded grey pill. They all have the same width; when there are too many, they shrink together while filling the whole bar (the one shown keeps its normal size); too narrow for its title, a tab shows only its site icon and ×; at their smallest, the bar scrolls. A link opened with Ctrl+click (or middle-click, or "Open link in new tab") opens right next to the tab it came from, in click order. Middle-click a tab to close it, drag and drop to reorder (the tab only moves left and right; its neighbours slide apart to open the spot where it will land, and an outline slides to the edges of that spot). The ‹ › arrows, in a small box at the end of the bar next to the address, go to the previous or next page of the tab shown, like `back` and `fwd` (the mouse back / forward buttons do the same, including going back to a results or AI screen), and the wheel scrolls the tabs when they overflow. In split, each pane has its own tabs: the tab bar splits like the terminal, with a + and arrows on each side; a tab dragged onto the other pane's bar moves to that pane, and closing or moving the last tab of a pane ends the split; the address bar splits too: each pane has its own, with its buttons, just above its terminal (it acts on its pane). A tab dragged down leaves for its own window, which follows the mouse (alone in its window, the window itself moves, in any direction, and a full-screen window goes back to normal size; on Windows, the only tab of a window moves it exactly like its title bar, with snapping to the screen edges); over another window's tab bar, that bar is outlined in the accent color and marks the spot, the dragged window fades by half, and dropped there it joins at that spot (a full-screen window stays full screen), and a window left without tabs closes. Each window has its own tabs, split and terminal. The address box has a fixed width and only shows the site; click it to see the full address. A click anywhere in the terminal puts the cursor in the command line. In the terminal, right-click copies the selected text, or pastes the clipboard into the command line when nothing is selected. On a video, right-click offers “Picture in picture” (even under YouTube's overlay), then “Exit picture in picture”.

Mobile mode (Ctrl+Alt+M): a popup at the top left offers several phones (iPhone, Pixel, Galaxy, iPad Mini) or a resolution typed by hand, which can be saved under a name (✕ deletes it). Pages reload believing they run on that phone (screen size, density, touch screen, user agent) and show at its size, in the middle of the screen; "desktop" goes back to the normal view.

## Extensions

On the Chrome Web Store, the "Add to Chrome" button works as in Brave: Zenith gives the store the install API Chrome reserves for it, asks for confirmation (with the extension's permissions), then installs it; "Remove from Chrome" uninstalls it. If the store does not use that API, an "Add to Zenith" button appears at the bottom right of the page. Typing `ext add` on the page does the same. `ext add` also takes a Chrome Web Store link, an extension id or an unpacked extension folder. Each pinned extension has a badge with its logo in the status bar, which follows the extension as in Chrome (changing logo, number of blocked ads…); a click or Alt+n (n: its number in `ext`) opens its popup. Electron supports only part of the Chrome extension APIs; the [electron-chrome-extensions](https://github.com/samuelmaddock/electron-browser-shell/tree/master/packages/electron-chrome-extensions) library adds tabs, windows, notifications, cookies and permissions (an extension can open a tab, for instance). Zenith adds what is missing most often: `chrome.storage.sync` (kept on the computer), tab capture, history, bookmarks (read-only), the extension list, search, OAuth sign-in (`identity.launchWebAuthFlow`), the side panel (opened in a narrow window) and downloads; APIs with no equivalent (tab groups, sessions, fonts…) answer empty instead of crashing the extension. Ad blockers and content scripts work well; some more advanced extensions may still not work (`ext log <n>` tells why).

**Ad blocker:** [uBlock Origin](https://github.com/gorhill/uBlock) is preinstalled (badge 1 in the status bar, Alt+1 for its popup). The installer ships the latest version published when it was built; `ext add ublock` replaces it with the very latest. If you remove it with `ext rm`, it is not reinstalled. uBlock Origin Lite, the Chrome Web Store version, blocks with `declarativeNetRequest`, which Electron does not support: it blocks nothing here, and `ext` says so.


## AI

`ia <question>` shows a few sentences written by the chosen AI. `ia` alone lists the AIs: type a number to pick one. If it has no key yet, the page to create one opens; copy the key, then type `ia key <key>`.

| AI | Default model | Price |
| --- | --- | --- |
| Claude (Anthropic) | `claude-opus-5-5`, with web search and numbered sources | pay as you go |
| Gemini (Google AI Studio) | `gemini-3.8-flash` | free, with a daily limit |
| ChatGPT (OpenAI) | `gpt-5-mini` | pay as you go |
| Mistral AI | `mistral-small-latest` | free (Experiment plan) |
| Groq | `openai/gpt-oss-120b` | free, with a daily limit |
| OpenRouter | `openrouter/free` (picks a free model) | free, with a daily limit |
| Ollama | `llama3.2`, on your computer | free, no key ([ollama.com](https://ollama.com), then `ollama pull llama3.2`) |

- `ia connect <ai> <key>` picks the AI and saves its key in one go.
- `ia model <id>` changes the current AI's model (`ia model default` goes back to the default). When an AI retires a model, Zenith switches on its own to the current one (the one the AI recommends, or else the newest version of the same family) and remembers it.
- `ia logout [ai]` deletes the saved key, for example before lending the computer.

Each key stays on this computer, encrypted by the system when possible, and never appears on screen or in the command history. Nobody else who installs the app uses your key. The `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `MISTRAL_API_KEY`, `GROQ_API_KEY` and `OPENROUTER_API_KEY` variables work too. Only Claude searches the web; the others answer with what they know.

## WhatsApp, Messages, Gmail, Chat, Discord

The ⌃ arrow in the bottom bar opens the apps drawer: WhatsApp, Google Messages, Gmail, Google Chat and Discord, with their unread messages. A click opens the app above the bar, over the page, in 16:9 (drag its edges to resize it; that app keeps its size until Zenith restarts; ⛶ makes it full screen while it stays open; − and + in its bar, Ctrl+wheel or Ctrl + / - / 0 change its zoom, kept for that app); the same icon, ✕, the command or a click elsewhere in the window closes it. In the drawer, drag an app onto another to change their order. Right-click an app, "Pin to the bar", or drag it from the drawer to the bar: its icon stays next to the arrow, with its unread badge (a red dot on the arrow means something new in an app; the apps show no on-screen notifications). Right-click a pinned icon to unpin, reload or close it.

These are the real sites (web.whatsapp.com, messages.google.com, mail.google.com, chat.google.com, discord.com): you sign in once (QR code scanned from your phone for WhatsApp and Messages, which needs an Android phone), each in its own session, separate from the tabs, except Gmail, which shares the tabs' session: it has the Google accounts signed in on the site, and an account added in the app ("Add another account") shows in it once signed in. An app opened once loads in the background on later launches for notifications and badges; "Close the app" (or `whatsapp close`) stops it without signing out. Links to other sites open in a tab.

## Protected videos (Netflix, Disney+…)

Zenith is built on [castLabs' Electron](https://github.com/castlabs/electron-releases), which adds Widevine, Google's module that decrypts protected videos. On first launch, Widevine downloads itself (a few seconds); then Netflix, Disney+, Prime Video and the others play as in Chrome. Netflix also requires the app to be signed by castLabs (VMP signature): this is done when the Windows and macOS installers are built, not when the app runs from source (error M7701-1003). On Linux, services limit the quality (often 720p).

## Updates

A check runs at every launch (`update auto off` turns it off); `update` runs it on demand. At the same time, extensions installed from the Chrome Web Store and uBlock Origin update themselves when a new version exists (the terminal says so). Extensions added from a folder are left alone.

**Installed app** (from a Releases installer):

- `update` compares the installed version with the latest GitHub Release and says when a new installer is out, with a recap of what each version since yours brings.
- `update -v` lists the published versions; type a number to read that version's notes in the terminal, then install it if you want (an older one too). `update -v 0.1.12` goes straight to that version.
- `update install` downloads the new installer, applies it and restarts the app. On macOS (unsigned app, where automatic updates are impossible), it opens the Release page to download the `.dmg`.
- When startup finds an update, a green arrow shows up at the left of the command bar: a click runs `update install`. On Android, Zenith also checks the latest Release at startup, or when you tap “check” in Settings › About, and offers to install the new APK.
- Electron and Chromium ship with the installer: each new Release updates them.

**Run from source** (`npm start`):

- `update` checks the Electron (and so Chromium) version, against the versions published by castLabs, and new commits in the repository.
- `update install` pulls the code (`git pull`), then updates dependencies without changing Electron's major version: security fixes, with no risk of breakage.
- `update electron` moves to the very latest major castLabs Electron version, to be tested.

The app closes, the update runs with the system's `node` (on Windows, Electron cannot be replaced while it runs), then it restarts and shows the report in the terminal.

## Security

- Each site runs in Chromium's sandbox, with no access to Node or the computer.
- Camera, microphone, location, notifications, clipboard, screen sharing, opening external apps: each request from a site asks in the terminal (Enter or `y` yes, `a` always, `x` never, `n` no). `perm` lists the saved choices.
- The Chromium version is Electron's: run `update install` when the app says so to get security fixes.
- Google sign-in: Google rejects Electron-based browsers ("This browser or app may not be secure"). On `accounts.google.com` only, Zenith therefore presents itself as Firefox; during that sign-in, uBlock Origin is paused (Electron does not let both filter requests at the same time). Google may block this workaround at any time.
- Security keys (YubiKey and other FIDO2 keys): sign-in goes through the system dialog (Windows Hello on Windows). If the key holds several accounts for the site, the terminal asks which one to use.
- No anti-phishing protection (Google Safe Browsing) like in Chrome.

## Data

Bookmarks, history and settings are JSON files in Electron's data folder (`~/.config/Zenith` on Linux, `%APPDATA%\Zenith` on Windows, `~/Library/Application Support/Zenith` on macOS).

The same folder holds `zenith.log`, the log: each launch, the loading of each extension and any crash. If Zenith crashes while starting, the next launch disables the extension at fault (or all of them when it cannot tell which) and says so in the terminal; `ext on <n>` turns them back on.

Run from source, the app uses a separate folder, `Zenith-dev` (copied from `Zenith` the first time): the installed app encrypts its cookies with a key the development version cannot read.

## Privacy

Zenith collects no data about you and has no telemetry. Besides the websites you open yourself, it connects on its own only to:

- GitHub (`github.com`, `api.github.com`), at every launch, to look for a new version of Zenith and of uBlock Origin;
- the Chrome Web Store update service (`clients2.google.com`), at every launch, to look for new versions of the extensions installed from the store;
- Google's component servers (`update.googleapis.com`, `dl.google.com`), to download Widevine and its updates (protected videos);
- the websites in your bookmarks (`/favicon.ico`), once per site, to show their logo in the bookmarks when you have not visited them yet.

Those automatic checks can be turned off in the Windows installer (the privacy page, shown during installation, has a checkbox for them) or at any time with `update auto off`; `update` still works on demand.

Everything else happens only when you ask for it, and then goes to a service you chose, under that service's own privacy policy:

- the search engine you chose (`engine`), when you search;
- the AI you chose (`ia use`), when you type `ia <question>`, with your question;
- [uBlock Origin](https://github.com/gorhill/uBlock/wiki/Privacy-policy) downloads its filter lists from the lists' servers;
- the extensions you install, under their own privacy policies.

## License
Emeric Krikor Keskin ([Rycrem](https://github.com/Rycrem)).

GPL-3.0 or later (see [LICENSE](LICENSE)), because of the electron-chrome-extensions library, distributed under GPL-3.0.
