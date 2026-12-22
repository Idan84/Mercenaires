<?php
// Blood & Wages — les PNG d'équipement qu'Idan dépose sur Hostinger, dans media/Equipements_PNG/ et ses sous-dossiers
// (Idan, 2026-12-22 : « Comment je fais pour remplacer rapidement tous les JPEG d'équipement par des PNG ? » ;
// majuscules indifférentes). Le jeu ne lit pas ce dossier : scripts/integrer-depots.js les intègre comme les dépôts de
// la Design Lab (master dans assets-src/Equipements/, versions du jeu par scripts/build-equipment.js).
// Réponse : {"version":1,"base":"media/Equipements_PNG",
//            "files":[{"path":"Armes/Hache_guerre_2.png","octets":…,"date":"2026-12-22T17:00:00Z"}]}.
// La taille et la date disent si un fichier a changé depuis son intégration. Voir docs/DEPLOYMENT.md.

declare(strict_types=1);

require __DIR__ . '/lib/avatar-index.php';

$site = dirname(__DIR__);
$base = avatar_find_dir($site, ['media', 'equipements_png']);
$files = [];
if ($base !== null) {
    foreach (avatar_image_files($site . '/' . $base) as $rel) {
        if (!in_array(strtolower(pathinfo($rel, PATHINFO_EXTENSION)), ['png', 'webp'], true)) {
            continue;
        }
        $full = $site . '/' . $base . '/' . $rel;
        $files[] = [
            'path' => avatar_utf8($rel),
            'octets' => (int) @filesize($full),
            'date' => gmdate('Y-m-d\TH:i:s\Z', (int) @filemtime($full)),
        ];
    }
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-cache');
echo json_encode(['version' => 1, 'base' => $base ?? 'media/Equipements_PNG', 'files' => $files],
    JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
