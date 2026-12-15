'use strict';

const { app, BrowserWindow } = require('electron');
const { t } = require('../../../commons/i18n');
const state = require('../state');
const modal = require('../panels/modal');

// Site ou proxy qui demande une authentification HTTP (Basic, Digest… : en-tête WWW-Authenticate,
// comme Elasticsearch) : Zenith demande le nom d'utilisateur et le mot de passe, comme Chrome.
// Annuler laisse passer la réponse 401 du site. Une question à la fois : les suivantes attendent.
let queue = Promise.resolve();

function siteHost(url, info) {
  try {
    return new URL(url).host;
  } catch {
    return info.port ? `${info.host}:${info.port}` : info.host;
  }
}

async function ask(wc, details, info, callback) {
  if (wc && wc.isDestroyed()) return callback();
  const parent = wc ? BrowserWindow.fromWebContents(wc) : null;
  const w = (wc && state.windowOf(wc)) || (parent && state.windowOf(parent.webContents)) || null;
  const host = info.isProxy ? `${info.host}:${info.port}` : siteHost(details.url, info);
  const insecure = !info.isProxy && /^http:/i.test(details.url);
  const got = await state.inWindow(w, () => modal.confirmModal({
    title: info.isProxy ? t('Connexion au proxy') : t('Connexion requise'),
    message: info.isProxy ? t('Le proxy {host} demande un nom d\'utilisateur et un mot de passe.', { host }) : t('{host} demande un nom d\'utilisateur et un mot de passe.', { host }),
    detailLabel: info.realm ? t('Message du site : {realm}', { realm: info.realm }) : '',
    details: insecure ? [t('Connexion non sécurisée (HTTP) : le mot de passe passe en clair sur le réseau.')] : [],
    fields: [
      { name: 'user', label: t('Nom d\'utilisateur') },
      { name: 'pass', label: t('Mot de passe'), type: 'password' },
    ],
    ok: t('Se connecter'),
    cancel: t('Annuler'),
    parent: parent && parent.isVisible() ? parent : null,
  }));
  if (got) callback(got.user, got.pass);
  else callback();
}

function setupHttpAuth() {
  app.on('login', (event, wc, details, info, callback) => {
    event.preventDefault();
    queue = queue.then(() => ask(wc, details, info, callback)).catch(() => callback());
  });
}

Object.assign(module.exports, { setupHttpAuth });
