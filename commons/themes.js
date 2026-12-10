'use strict';

// Couleurs d'accent (commande « theme ») et couleurs des modes nuit/jour, pour le PC et le mobile.
const THEMES = { ambre: '#F2A541', vert: '#7FD18B', cyan: '#6CC5D9', rose: '#E07AA8', violet: '#B48CF2' };
const PRIVATE_ACCENT = '#E5484D';
const BACKGROUND = { nuit: '#0E1116', jour: '#F6F7F9' };

const customColor = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : null);
const accentOf = (theme) => THEMES[theme] || customColor(theme) || THEMES.ambre;

module.exports = { THEMES, PRIVATE_ACCENT, BACKGROUND, customColor, accentOf };
