<?php
// Blood & Wages — index des avatars des montures qu'Idan dépose sur Hostinger, dans media/Avatars_Montures/
// (Idan, 2026-12-22 : « comme les avatars de mercenaires, un dossier sur le FTP dans lequel le jeu va piocher » ;
// majuscules indifférentes). Un avatar = « Destrier_12.jpg » (9:16) et « Destrier_12_square.jpg » (carré) ; le jeu
// les range par type de monture (game-core/avatar-catalog.js, buildMountAvatarCatalog).
// Réponse : {"version":1,"base":"media/Avatars_Montures","complete":true,
//            "files":[{"path":"Destrier_12.jpg","w":…,"h":…,"keywords":[…]}]}. Voir docs/DEPLOYMENT.md.

declare(strict_types=1);

require __DIR__ . '/lib/avatar-index.php';

$site = dirname(__DIR__);
$base = avatar_find_dir($site, ['media', 'avatars_montures']);
$index = $base === null
    ? ['version' => AVATAR_INDEX_VERSION, 'complete' => true, 'files' => []]
    : avatar_index($site . '/' . $base, __DIR__ . '/.cache/montures-index.json');
$index = ['version' => $index['version'], 'base' => $base ?? 'media/Avatars_Montures'] + $index;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-cache');
echo json_encode($index, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
