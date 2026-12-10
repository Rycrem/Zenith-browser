'use strict';

// VPN : sur le PC, Zenith lance l'appli choisie (Hotspot Shield, Proton VPN…) et dit si un VPN semble
// actif ; sur Android, il fait aussi lui-même le VPN avec un profil WireGuard importé. Partagé par le PC (commande « vpn ») et le mobile (menu ⋮, réglages).
// Les applis sont reconnues à leur nom : installées sur le téléphone, dossier ou carte réseau sur le PC.
const PROVIDERS = [
  { id: 'hotspot', name: 'Hotspot Shield', match: /hotspot\s*shield/i },
  { id: 'proton', name: 'Proton VPN', match: /proton\s*vpn/i },
  { id: 'nord', name: 'NordVPN', match: /nord\s*(vpn|lynx)/i },
  { id: 'surfshark', name: 'Surfshark', match: /surfshark/i },
  { id: 'express', name: 'ExpressVPN', match: /express\s*vpn/i },
  { id: 'mullvad', name: 'Mullvad VPN', match: /mullvad/i },
  { id: 'windscribe', name: 'Windscribe', match: /windscribe/i },
  { id: 'wireguard', name: 'WireGuard', match: /wireguard/i },
];

// « hotspot », « Hotspot Shield », « proton »… : le fournisseur, sinon null.
function findProvider(text) {
  const s = String(text || '').trim();
  if (!s) return null;
  return PROVIDERS.find((p) => p.id === s.toLowerCase() || p.match.test(s) || p.name.toLowerCase().startsWith(s.toLowerCase())) || null;
}

// Fournisseur d'une appli installée ({ name, id }), sinon null.
function providerOfApp(app) {
  return PROVIDERS.find((p) => p.match.test(app.name || '') || p.match.test(app.id || '')) || null;
}

// Carte réseau qui ressemble à un tunnel VPN (tun, tap, wg, NordLynx, Hotspot Shield…).
function looksLikeVpnInterface(name) {
  return /^(tun|tap|wg|ppp|utun|ipsec)\d*|wireguard|nordlynx|hotspot|proton|mullvad|windscribe|surfshark|expressvpn|\bvpn\b/i.test(name || '');
}

// Profil WireGuard (fichier .conf de ton fournisseur : Proton, Mullvad, Surfshark…) : vérifie qu'il est
// complet et en tire ce qu'on affiche. null si ce n'est pas un profil WireGuard utilisable.
function parseWireguard(text) {
  let section = '';
  const v = {};
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const sec = /^\[(\w+)\]$/.exec(line);
    if (sec) section = sec[1].toLowerCase();
    else if (line.includes('=')) v[`${section}.${line.slice(0, line.indexOf('=')).trim().toLowerCase()}`] = line.slice(line.indexOf('=') + 1).trim();
  }
  if (!v['interface.privatekey'] || !v['peer.publickey'] || !v['peer.endpoint']) return null;
  return { endpoint: v['peer.endpoint'], address: v['interface.address'] || '', dns: v['interface.dns'] || '' };
}

// Le même profil limité à une appli (Zenith seul passe par le VPN), ou tel quel pour tout l'appareil.
function wireguardFor(text, pkg) {
  const clean = String(text || '').split(/\r?\n/).filter((l) => !/^\s*(Included|Excluded)Applications\s*=/i.test(l)).join('\n');
  return pkg ? clean.replace(/^\s*\[Interface\]\s*$/im, `[Interface]\nIncludedApplications = ${pkg}`) : clean;
}

module.exports = { PROVIDERS, findProvider, providerOfApp, looksLikeVpnInterface, parseWireguard, wireguardFor };
