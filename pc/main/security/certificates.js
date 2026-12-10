'use strict';

const { app, shell } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { t, getLang } = require('../../../commons/i18n');

// Dernier certificat présenté par chaque site, retenu au passage pendant la vérification (qui reste
// celle de Chromium) : Electron ne donne pas le certificat d'une page chargée sans erreur.
const seen = new Map(); // « p|hôte » (p en navigation privée) → { cert, ok }

function watchCertificates(ses, priv = false) {
  ses.setCertificateVerifyProc((req, callback) => {
    const key = `${priv ? 'p' : ''}|${req.hostname}`;
    seen.delete(key);
    if (seen.size > 500) seen.delete(seen.keys().next().value);
    seen.set(key, { cert: req.certificate, ok: req.verificationResult === 'net::OK' });
    callback(-3);
  });
}

function siteOf(tab) {
  try {
    const u = new URL(tab.url);
    return /^https?:$/.test(u.protocol) ? u : null;
  } catch {
    return null;
  }
}

function certOf(tab) {
  const u = siteOf(tab);
  return u && u.protocol === 'https:' ? seen.get(`${tab.private ? 'p' : ''}|${u.hostname}`) || null : null;
}

const date = (s) => new Date(s * 1000).toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
// Empreinte SHA-256 en hexadécimal, comme dans Chrome et Windows.
const sha256 = (pem) => crypto.createHash('sha256').update(Buffer.from(pem.replace(/-----[^-]+-----|\s/g, ''), 'base64')).digest('hex').toUpperCase().match(/../g).join(' ');
const who = (p) => [p.commonName, p.organizations && p.organizations[0]].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(' · ') || '?';

// État du cadenas de la barre d'adresse : null (pas un site), 'http', 'ok', 'error' ou 'unknown'.
function certState(tab) {
  const u = siteOf(tab);
  if (!u) return null;
  if (u.protocol === 'http:') return 'http';
  const c = certOf(tab);
  return c ? (c.ok ? 'ok' : 'error') : 'unknown';
}

// Popup du bouton cadenas de la barre d'adresse.
function certData(tab) {
  const u = siteOf(tab);
  const base = { title: t('certificat'), host: u ? u.host : '', labels: { open: t('Ouvrir dans le système'), copy: t('Copier (PEM)') } };
  if (!u) return { ...base, state: 'none', summary: t('Cette page n\'est pas un site web.') };
  if (u.protocol === 'http:') return { ...base, state: 'http', summary: t('Connexion non sécurisée : ce site n\'utilise pas HTTPS, il n\'a pas de certificat.') };
  const c = certOf(tab);
  if (!c) return { ...base, state: 'none', summary: t('Certificat pas encore lu : recharge la page (F5).') };
  const { cert } = c;
  const chain = [];
  for (let x = cert; x && chain.length < 6; x = x.issuerCert) chain.push(who(x.subject));
  return {
    ...base,
    state: c.ok ? 'ok' : 'error',
    summary: c.ok ? t('Connexion sécurisée : certificat valide.') : t('Certificat refusé par la vérification, accepté à ta demande.'),
    rows: [
      [t('Délivré à'), who(cert.subject)],
      [t('Délivré par'), who(cert.issuer)],
      [t('Valide du'), date(cert.validStart)],
      [t('Expire le'), date(cert.validExpiry)],
      [t('Empreinte SHA-256'), sha256(cert.data)],
      [t('Numéro de série'), cert.serialNumber],
    ],
    chain,
  };
}

// « Ouvrir dans le système » : le visualiseur de certificats de Windows (ou du système) ouvre le fichier .crt.
async function certAction(tab, action) {
  const c = certOf(tab);
  if (!c) return;
  if (action === 'copy') return require('electron').clipboard.writeText(c.cert.data);
  if (action !== 'open') return;
  const file = path.join(app.getPath('temp'), `${siteOf(tab).hostname.replace(/[^a-z0-9.-]/gi, '_')}.crt`);
  fs.writeFileSync(file, c.cert.data);
  const err = await shell.openPath(file);
  if (err) throw new Error(err);
}

Object.assign(module.exports, { watchCertificates, certState, certData, certAction });
