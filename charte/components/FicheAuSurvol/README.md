# FicheAuSurvol

La fiche qui s'ouvre au survol d'un mercenaire : ici ses deux zones validées, le cartouche du nom et les origines.

- Taille fixe : `fiche-largeur` × `fiche-hauteur`, fond `hc-fond`, ombre `ombre-fiche` ; le portrait à gauche (34 % de la largeur), le cartouche en haut à droite, la page (`hc-page`, papier froissé) dessous.
- Zone 1, le cartouche : la texture de la barre de la culture ; le nom (style `nom-fiche`, réduit à partir de 20 caractères) et le titre (style `titre-fiche`, au masculin pour tous), lettres remplies de la texture du parchemin sur `hc-parchemin`, ombres `ombre-nom-fiche` et `ombre-titre-fiche` ; de part et d'autre du titre, l'ornement de la culture et son miroir.
- Les origines figurent au pied du portrait sur un dégradé sombre. Les pictos du peuple, de la culture et, si elle existe, de l’ascendance reprennent les jetons `picto-origine` et `ombre-picto`. Le peuple et la culture occupent la première ligne (`phrase-origine`). La seconde, en italique (`ascendance-fiche`), apparaît uniquement si le mercenaire a une ascendance.
- Le reste de la fiche (caractéristiques, tags…) n'est pas encore dans la charte.
