'use strict';

// VPN : Zenith ne fait pas lui-même le VPN, il lance l'appli choisie (Hotspot Shield, Proton VPN…)
// et dit si un VPN semble actif. Partagé par le PC (commande « vpn ») et le mobile (menu ⋮, réglages).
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

module.exports = { PROVIDERS, findProvider, providerOfApp, looksLikeVpnInterface };
