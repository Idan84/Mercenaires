<?php
// Blood & Wages — index des avatars des ennemis qu'Idan dépose sur Hostinger, dans media/Avatars_Ennemis/
// (Idan, 2026-12-25 : « J'ai fait des 9:16 et des carrés… On peut les intégrer comme les PNG equipement ? » ;
// « On peut faire Gobelin_Lancier_T1 »). Un avatar = « Gobelin_Lancier_T1.jpg » (9:16) et
// « Gobelin_Lancier_T1_square.jpg » (carré) ; le jeu les range par ligne et par tier (game-core/avatar-catalog.js,
// buildEnemyAvatarCatalog).
// Réponse : {"version":1,"base":"media/Avatars_Ennemis","complete":true,
//            "files":[{"path":"Gobelin_Lancier_T1.jpg","w":…,"h":…,"keywords":[…]}]}. Voir docs/DEPLOYMENT.md.

declare(strict_types=1);

require __DIR__ . '/lib/avatar-index.php';

$site = dirname(__DIR__);
$base = avatar_find_dir($site, ['media', 'avatars_ennemis']);
$index = $base === null
    ? ['version' => AVATAR_INDEX_VERSION, 'complete' => true, 'files' => []]
    : avatar_index($site . '/' . $base, __DIR__ . '/.cache/ennemis-index.json');
$index = ['version' => $index['version'], 'base' => $base ?? 'media/Avatars_Ennemis'] + $index;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-cache');
echo json_encode($index, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
