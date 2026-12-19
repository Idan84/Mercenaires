# Kit « Registre » (Chatty, Idan, 2026-12-10)

Les ornements dorés que Chatty a envoyés pour l'onglet Contrat de la fiche complète (son « envoi 2 »), et le panneau de
cuir rouge à coins de laiton qu'Idan a fourni pour la page « Dépenses » (« surtout le cuir rouge, il est très beau »).
Rangés dans la librairie à la demande d'Idan (2026-12-10 : « Mets également les ornements envoyés avant et le cuir rouge de
côté dans notre librairie »).

Les sources sont gardées telles qu'envoyées (PNG détourés, WebP pour le cuir). Les copies WebP du jeu (qualité 90, alpha
intact, taille d'origine ; le cuir rogné de sa marge transparente) sont dans `prototype-web/assets/kit/ornements/` et
`prototype-web/assets/kit/cuirs/` ; la charte les montre (groupes Ornements dorés et Cuirs, `scripts/build-charte.js`).

| Fichier | Pièce | Taille |
|---|---|---|
| `coin-dore-{haut,bas}-{gauche,droit}.png` | Coin de cadre doré fin, à l'angle en escalier | 426 × 405 |
| `coin-laiton-{haut,bas}-{gauche,droit}.png` | Coin de laiton ciselé, à rivet | 377 × 370 |
| `volute-{haut,bas}-{gauche,droit}.png` | Volute d'angle dorée (rinceaux) | 406 × 352 |
| `anneau-fin.png` | Anneau doré fin (le tour du camembert) | 512 × 512 |
| `ornement-croix.png` | Filet doré à la croix (sous un titre) | 451 × 85 |
| `laurier-gauche.png`, `laurier-droit.png` | Branches de laurier (de part et d'autre d'un cartouche) | 212 × 467 |
| `panneau-cuir-rouge.webp` | Panneau de cuir rouge cousu, quatre coins de laiton (taille fixe : une seule image) | 1219 × 1290 |

Le coin « haut gauche » est celui qui se pose dans l'angle haut gauche d'un panneau ; le laurier « gauche » est celui
qui se pose à gauche (courbé comme une parenthèse ouvrante).

## L'onglet Contrat (validé par Idan le 2026-12-19)

Les images propres à l'onglet, envoyées ensuite (Chatty, Idan), et leurs copies du jeu dans
`prototype-web/assets/fiche/contrat/` :

| Source | Copie du jeu | Ce que c'est, comment elle a été préparée |
|---|---|---|
| `fond-recettes.webp` (1363 × 1154) | `parchemin-recettes.webp` | Le parchemin des recettes (coins fleuris, filet), d'Idan ; tel quel (WebP qualité 88) |
| `fond-bilan.webp` (2000 × 667) | `pied-bilan.webp` (1940 × 224) | Le bandeau du bilan (velours vert, cadre doré, deux filets, un ornement), d'Idan ; rogné à sa partie opaque |
| `disque-cuir-{rouge,ocre,violet,brun,pierre}.webp` (1254 × 1254) | même nom (640 × 640) | Les disques de cuir du camembert, de Chatty ; recadrés sur leur cercle (opacité > 50 %) puis ramenés à 640 × 640 pour que leurs anneaux se raccordent |
| `kit/cadres/anneau.webp` (le kit doré) | `anneau-kit-fin.webp` (600 × 600) | L'anneau du kit affiné à 62 % de son épaisseur, biseau gardé : `convert anneau.webp -resize 600x600! -channel RGBA -virtual-pixel transparent -fx "dx=i-299.5; dy=j-299; rr=hypot(dx,dy); ro=296.5; kk=0.62; rn=ro-kk*42.2; ss=(ro-(ro-rr)/kk)/max(rr,0.001); rr<rn-1 ? 0 : u.p{299.5+dx*ss, 299+dy*ss}"` |

Le reste de l'onglet vient de la librairie : le cuir rouge (`kit/cuirs/panneau-cuir-rouge.webp`), le filet à la croix et
les lauriers (`kit/ornements/`), la barre (`kit/bordures/barre.webp`), le petit rond doré (`kit/icones/rond-coche.webp`)
et la plaque du cartouche (`kit/cadre-dialogue/planche2-08.webp`).
