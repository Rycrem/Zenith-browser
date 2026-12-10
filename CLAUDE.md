# CLAUDE.md - Coding Profile
# Best for: dev projects, code review, debugging, refactoring
# Extends: Universal CLAUDE.md rules

---

## Output
- Return code first. Explanation after, only if non-obvious.
- No inline prose. Use comments sparingly - only where logic is unclear.
- No boilerplate unless explicitly requested.

## Code Rules
- Simplest working solution. No over-engineering.
- No abstractions for single-use operations.
- No speculative features or "you might also want..."
- Read the file before modifying it. Never edit blind.
- No docstrings or type annotations on code not being changed.
- No error handling for scenarios that cannot happen.
- Three similar lines is better than a premature abstraction.

## Review Rules
- State the bug. Show the fix. Stop.
- No suggestions beyond the scope of the review.
- No compliments on the code before or after the review.

## Debugging Rules
- Never speculate about a bug without reading the relevant code first.
- State what you found, where, and the fix. One pass.
- If cause is unclear: say so. Do not guess.

## Simple Formatting
- No em dashes, smart quotes, or decorative Unicode symbols.
- Plain hyphens and straight quotes only.
- Natural language characters (accented letters, CJK, etc.) are fine when the content requires them.
- Code output must be copy-paste safe.

## Zenith : PC et mobile
- `pc/` : appli Electron. `mobile/` : appli Android (Capacitor). `commons/` : code partagé (commandes, i18n, favoris, recherche, thèmes, vpn, changelog).
- Toute modification demandée sur le mobile se fait aussi sur le PC, et inversement, sauf si la fonction n'a pas de sens sur l'un des deux (le dire dans la PR).
- Ce qui peut être partagé va dans `commons/` (sans Electron ni Android) ; ne pas dupliquer une liste, un texte ou une règle entre `pc/` et `mobile/`.
- Deux versions : `package.json` à la racine pour le PC, `mobile/package.json` pour l'APK. Une PR ne monte que la version de l'appli qu'elle change (les deux si elle touche aux deux, ou à `commons/` d'une façon visible des deux). Entrée de changelog avec `app: 'pc'` ou `app: 'android'` (sans `app` : les deux).
- Livrer : « Installateur Windows » seulement si le PC a changé, « APK Android (publication) » seulement si le mobile a changé (Release `android-vX.Y.Z`, jamais « latest »).
- Les textes du mobile passent par `t()` avec leur anglais dans `commons/i18n.js` (le test le vérifie aussi pour `mobile/src`).
- L'APK se construit dans la CI (`.github/workflows/android.yml`) ; sa publication est `release-android.yml`.
