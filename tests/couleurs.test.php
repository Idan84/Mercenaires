<?php
// Les couleurs des cultures réglées dans la Design Lab (prototype-web/api/lib/couleurs.php,
// prototype-web/design/api/couleurs.php ; Idan, 2026-12-26) : les cultures et le format acceptés, les versions (jamais
// d'écrasement), media/couleurs-cultures/actuel.json, l'historique.
// Usage : php tests/couleurs.test.php

declare(strict_types=1);

require __DIR__ . '/../prototype-web/api/lib/couleurs.php';

function check(bool $ok, string $message): void
{
    if (!$ok) {
        fwrite(STDERR, "ÉCHEC : $message\n");
        exit(1);
    }
}

$root = dirname(__DIR__);
// Les clés : celles de la table publiée avec le site (data/culture-colors.json, copie de data/reference/).
$site = sys_get_temp_dir() . '/couleurs-site-' . bin2hex(random_bytes(4));
mkdir($site . '/data', 0755, true);
copy($root . '/data/reference/culture-colors.json', $site . '/data/culture-colors.json');
$cles = couleurs_cles($site);
check(count($cles) === 32 && in_array('elfes-noirs', $cles, true), 'les 32 cultures de la table');

// Acceptées : rien (toutes au dépôt), quelques cultures en #rrggbb, majuscules comprises.
check(couleurs_verifier([], $cles) === null, 'aucune couleur');
check(couleurs_verifier(['elfes-noirs' => '#5B2463', 'cites-libres' => '#7a1f1c'], $cles) === null, 'deux couleurs');
// Refusées : une liste, une culture inconnue, un format douteux.
check(couleurs_verifier(['#5b2463'], $cles) !== null, 'une liste');
check(couleurs_verifier(['inconnue' => '#5b2463'], $cles) !== null, 'une culture inconnue');
check(couleurs_verifier(['elfes-noirs' => 'red'], $cles) !== null, 'un nom de couleur');
check(couleurs_verifier(['elfes-noirs' => '#5b246'], $cles) !== null, 'cinq chiffres');
check(couleurs_verifier(['elfes-noirs' => '#5b2463;}'], $cles) !== null, 'du CSS en plus');
check(couleurs_verifier('#5b2463', $cles) !== null, 'pas un objet');
// Rangées dans l'ordre de la table, en minuscules.
check(couleurs_normaliser(['elfes-noirs' => '#5B2463', 'tribus-nordiques' => '#6B727A'], $cles)
    === ['tribus-nordiques' => '#6b727a', 'elfes-noirs' => '#5b2463'], 'l\'ordre de la table et les minuscules');

// Les versions : la première part de 0 ; une demande qui ne part pas de la dernière est refusée (deux onglets).
$dossier = couleurs_dossier($site . '/media');
check(is_file($dossier . '/.htaccess') && str_contains((string) file_get_contents($dossier . '/.htaccess'), 'Require all denied'),
    'le dossier refuse les scripts');
check(couleurs_actuel($dossier) === null, 'pas encore de version');
$un = couleurs_enregistrer($dossier, ['elfes-noirs' => '#5b2463'], 0, 'Premier réglage', 'idan');
check($un['ok'] && $un['fiche']['version'] === 1 && $un['fiche']['cultures'] === 1, 'la première version');
$actuel = json_decode((string) file_get_contents($dossier . '/actuel.json'), true);
check($actuel['couleurs'] === ['elfes-noirs' => '#5b2463'] && $actuel['note'] === 'Premier réglage', 'actuel.json');
$refus = couleurs_enregistrer($dossier, ['elfes-noirs' => '#000000'], 0, '', 'idan');
check(!$refus['ok'] && $refus['actuel']['version'] === 1 && !isset($refus['actuel']['couleurs']), 'pas d\'écrasement');
$deux = couleurs_enregistrer($dossier, [], 1, 'Retour au dépôt', 'idan');
check($deux['ok'] && $deux['fiche']['version'] === 2, 'la deuxième version');
check(trim((string) file_get_contents($dossier . '/actuel.json')) !== '' && str_contains((string) file_get_contents($dossier . '/actuel.json'), '"couleurs":{}'),
    'aucune couleur : un objet vide, pas une liste');
$index = json_decode((string) file_get_contents($dossier . '/index.json'), true);
check(array_column($index['historique'], 'version') === [2, 1], 'l\'historique, le plus récent d\'abord');
check(count(glob($dossier . '/*/couleurs.json')) === 2, 'chaque version gardée');

// Le point d'entrée a les gardes de l'atelier.
$api = (string) file_get_contents($root . '/prototype-web/design/api/couleurs.php');
check(str_contains($api, 'depot_garder($site)') && str_contains($api, 'couleurs_verifier('), 'les gardes du point d\'entrée');

foreach (array_reverse(glob($site . '/{,*/,*/*/,*/*/*/}{.,}*', GLOB_BRACE) ?: []) as $f) {
    if (basename($f) !== '.' && basename($f) !== '..') {
        is_dir($f) ? @rmdir($f) : @unlink($f);
    }
}
echo "Couleurs des cultures : cultures et format, versions sans écrasement, actuel.json, historique OK\n";
