# Fiche complète du mercenaire : les sources

Depuis le 2026-12-27, la fiche complète vit dans le jeu (Idan : « Bible : 1 »). La bible (l'artefact « Contenu de la
fiche mercenaire ») redevient notre outil de travail : ce qu'on y change ne touche plus le jeu tant que JC ne l'a pas
reporté ici. Le dernier export depuis la bible était identique à ce que le jeu affichait.

- `fiche.json` : le gabarit (toile 3840 × 2160), les onglets dans leur ordre, l'onglet ouvert d'abord, les blocs posés
  (zone, x, y, w, h en px de la toile ; onglet `*` : visible partout).
- `images.json` : les petites images de la page (étoiles, cœurs), en data: URI.
- `commun.css` : le CSS commun à tous les blocs.
- `rendus/<bloc>.css`, `rendus/<bloc>.html` (Mustache), `rendus/<bloc>.textes.json` (ses mots, s'il en a) : le rendu
  de chaque bloc posé. Chaque bloc est dans sa bulle (shadow DOM) : son CSS ne touche rien d'autre.

Après une modification : `node scripts/build-fiche-complete.js`, qui rassemble tout dans
`data/reference/fiche-complete.json`, le fichier que lit le jeu (`prototype-web/full-sheet-ui.js`).
`tests/full-sheet.test.js` refuse un fichier qui n'est pas à jour.
