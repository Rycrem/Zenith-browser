'use strict';

const { shell } = require('electron');
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { t } = require('../../../commons/i18n');
const V = require('../../../commons/vpn');
const state = require('../state');

// Commande « vpn » : choisir l'appli de VPN, la lancer, voir si un VPN semble actif.
// Zenith ne peut pas allumer ou couper le VPN d'une autre appli : il l'ouvre, on s'y connecte.

const provider = () => V.findProvider(state.settings.data.vpn);

function activeInterfaces() {
  return Object.keys(os.networkInterfaces()).filter(V.looksLikeVpnInterface);
}

// Windows : l'exécutable de l'appli dans Program Files ou les programmes de l'utilisateur.
function findWindowsExe(p) {
  const roots = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs')].filter(Boolean);
  const list = (d) => {
    try {
      return fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return [];
    }
  };
  for (const root of roots) {
    for (const dir of list(root).filter((e) => e.isDirectory() && p.match.test(e.name))) {
      const base = path.join(root, dir.name);
      const exes = [base, ...list(base).filter((e) => e.isDirectory()).map((e) => path.join(base, e.name))]
        .flatMap((d) => list(d).filter((e) => e.isFile() && /\.exe$/i.test(e.name) && !/unins|update|crash|helper|service/i.test(e.name)).map((e) => path.join(d, e.name)));
      const best = exes.find((f) => p.match.test(path.basename(f))) || exes[0];
      if (best) return best;
    }
  }
  return null;
}

async function launch(p, say) {
  const custom = state.settings.data.vpnPath;
  if (custom) {
    const err = await shell.openPath(custom);
    if (err) say(t('  impossible d\'ouvrir {path} : {err}', { path: custom, err }), 'err');
    else say(t('  ✓ {name} ouvert : connecte-toi depuis son appli', { name: p ? p.name : path.basename(custom) }), 'ok');
    return;
  }
  if (!p) {
    say(t('  choisis d\'abord ton VPN : vpn use hotspot (ou proton, nord, surfshark…)'), 'warn');
    return;
  }
  if (process.platform === 'darwin') {
    execFile('open', ['-a', p.name], (err) => {
      if (err) say(t('  {name} introuvable : indique son chemin avec « vpn path <chemin> »', { name: p.name }), 'err');
    });
    say(t('  ✓ {name} ouvert : connecte-toi depuis son appli', { name: p.name }), 'ok');
    return;
  }
  const exe = process.platform === 'win32' ? findWindowsExe(p) : null;
  if (!exe) {
    say(t('  {name} introuvable : indique son chemin avec « vpn path <chemin> »', { name: p.name }), 'err');
    return;
  }
  const err = await shell.openPath(exe);
  if (err) say(t('  impossible d\'ouvrir {path} : {err}', { path: exe, err }), 'err');
  else say(t('  ✓ {name} ouvert : connecte-toi depuis son appli', { name: p.name }), 'ok');
}

function status(say) {
  const p = provider();
  const on = activeInterfaces();
  say(t('  VPN choisi : {name}', { name: p ? p.name : state.settings.data.vpn || t('aucun') }));
  if (state.settings.data.vpnPath) say(t('  chemin : {path}', { path: state.settings.data.vpnPath }), 'dim');
  say(on.length ? t('  ● un VPN semble actif ({list})', { list: on.join(', ') }) : t('  ○ aucun VPN détecté'), on.length ? 'ok' : 'dim');
  say(t('  vpn use <appli> · vpn on pour l\'ouvrir · vpn path <chemin> si elle n\'est pas trouvée'), 'dim');
}

async function vpnCommand(args, rest, say) {
  const sub = (args[0] || '').toLowerCase();
  const d = state.settings.data;
  if (!sub) return status(say);
  if (sub === 'use') {
    const name = rest.replace(/^\s*use\s*/i, '').trim();
    if (!name) {
      say(t('  vpn use <appli> : {list}', { list: V.PROVIDERS.map((p) => p.id).join(', ') }), 'warn');
      return;
    }
    const p = V.findProvider(name);
    d.vpn = p ? p.id : name;
    state.settings.save();
    say(t('  ✓ VPN : {name}', { name: p ? p.name : name }), 'ok');
    return;
  }
  if (sub === 'path') {
    const file = rest.replace(/^\s*path\s*/i, '').trim().replace(/^"(.*)"$/, '$1');
    if (file) d.vpnPath = file;
    else delete d.vpnPath;
    state.settings.save();
    say(file ? t('  ✓ chemin du VPN : {path}', { path: file }) : t('  ✓ chemin du VPN retiré'), 'ok');
    return;
  }
  if (sub === 'on' || sub === 'open') return launch(provider(), say);
  throw new Error('vpn [use <appli> | on | path <chemin>]');
}

Object.assign(module.exports, { vpnCommand, activeInterfaces, provider });
