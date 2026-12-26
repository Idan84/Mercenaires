<?php
// Blood & Wages — les couleurs des cultures réglées dans la Design Lab (Charte → Couleurs des cultures ; Idan, 2026-12-26 :
// « On garde uniquement la partie réglage des couleurs dans le design lab »). Rangées sur Hostinger, dans
// media/couleurs-cultures/, comme l'atelier des tags (atelier.php) :
// - actuel.json : la dernière version, lue par le jeu (reference-data.js, loadCultureColors) et par la Design Lab ;
// - <id>/couleurs.json : chaque version enregistrée (l'historique, pour ne jamais perdre le fil) ;
// - index.json : l'historique, le plus récent d'abord.
// Une couleur #rrggbb par culture, pour les seules cultures de data/culture-colors.json ; une culture absente garde la
// couleur du dépôt. Une version n'est enregistrée que sur la dernière (numéro attendu) : deux onglets ne s'écrasent pas.

declare(strict_types=1);

require_once __DIR__ . '/atelier.php';

const COULEURS_MAX_OCTETS = 64 * 1024;
// L'historique : les 200 dernières versions, puis la dernière de chaque jour.
const COULEURS_GARDER = 200;

// Les clés des cultures (tribus-nordiques…), telles que publiées avec le site (data/culture-colors.json).
function couleurs_cles(string $site): array
{
    $table = json_decode((string) @file_get_contents($site . '/data/culture-colors.json'), true);
    $cles = [];
    foreach (is_array($table) ? ($table['rows'] ?? []) : [] as $row) {
        if (is_string($row['cle'] ?? null)) {
            $cles[] = $row['cle'];
        }
    }
    if ($cles === []) {
        throw new RuntimeException('Table des couleurs des cultures introuvable sur le site.');
    }
    return $cles;
}

// null si les couleurs sont acceptables (un objet clé de culture → #rrggbb), sinon la raison.
function couleurs_verifier(mixed $couleurs, array $cles): ?string
{
    if (!is_array($couleurs) || ($couleurs !== [] && atelier_est_liste($couleurs))) {
        return 'Couleurs illisibles : un objet « culture → #rrggbb » est attendu.';
    }
    foreach ($couleurs as $cle => $hex) {
        if (!in_array($cle, $cles, true)) {
            return 'Culture inconnue : ' . mb_substr((string) $cle, 0, 60) . '.';
        }
        if (!is_string($hex) || preg_match('/^#[0-9a-fA-F]{6}$/', $hex) !== 1) {
            return 'Couleur illisible pour ' . $cle . ' : #rrggbb attendu.';
        }
    }
    return null;
}

// Les couleurs rangées : les clés dans l'ordre de la table, en minuscules.
function couleurs_normaliser(array $couleurs, array $cles): array
{
    $propres = [];
    foreach ($cles as $cle) {
        if (isset($couleurs[$cle])) {
            $propres[$cle] = strtolower($couleurs[$cle]);
        }
    }
    return $propres;
}

function couleurs_dossier(string $media): string
{
    $dossier = $media . '/couleurs-cultures';
    if (!is_dir($dossier) && !mkdir($dossier, 0755, true) && !is_dir($dossier)) {
        throw new RuntimeException('Impossible de créer media/couleurs-cultures/.');
    }
    $htaccess = $dossier . '/.htaccess';
    if (!is_file($htaccess)) {
        file_put_contents($htaccess, "# Couleurs des cultures de la Design Lab : du JSON, jamais de script.\nOptions -Indexes -ExecCGI\n"
            . "RemoveHandler .php .phtml .php3 .php4 .php5 .php7 .php8 .phar\n"
            . "<FilesMatch \"\\.(php|phtml|phar)\">\n  Require all denied\n</FilesMatch>\n"
            . "<IfModule mod_headers.c>\n  Header set X-Content-Type-Options \"nosniff\"\n  Header set Cache-Control \"no-cache\"\n</IfModule>\n");
    }
    return $dossier;
}

// La dernière version, ou null s'il n'y en a pas encore.
function couleurs_actuel(string $dossier): ?array
{
    $actuel = json_decode((string) @file_get_contents($dossier . '/actuel.json'), true);
    return is_array($actuel) && is_int($actuel['version'] ?? null) ? $actuel : null;
}

function couleurs_sans_contenu(array $fiche): array
{
    $couleurs = $fiche['couleurs'] ?? null;
    $fiche['cultures'] = is_array($couleurs) || is_object($couleurs) ? count((array) $couleurs) : 0;
    unset($fiche['couleurs']);
    return $fiche;
}

// Enregistre une nouvelle version, si la demande part de la dernière ($attendue : son numéro, 0 s'il n'y en a pas).
// Renvoie ['ok' => true, 'fiche' => …] ou ['ok' => false, 'actuel' => la dernière version (sans les couleurs)].
function couleurs_enregistrer(string $dossier, array $couleurs, int $attendue, string $note, string $auteur): array
{
    $verrou = fopen($dossier . '/.verrou', 'c');
    if ($verrou === false || !flock($verrou, LOCK_EX)) {
        throw new RuntimeException('Couleurs occupées, réessaie.');
    }
    try {
        $actuel = couleurs_actuel($dossier);
        $version = $actuel['version'] ?? 0;
        if ($attendue !== $version) {
            return ['ok' => false, 'actuel' => $actuel === null ? null : couleurs_sans_contenu($actuel)];
        }
        $id = gmdate('Ymd-His') . '-' . bin2hex(random_bytes(3));
        if (!mkdir($dossier . '/' . $id, 0755)) {
            throw new RuntimeException('Impossible de créer le dossier de la version.');
        }
        $fiche = [
            'version' => $version + 1,
            'id' => $id,
            'date' => gmdate('c'),
            'auteur' => $auteur,
            'note' => $note,
            'couleurs' => (object) $couleurs,
        ];
        atelier_ecrire($dossier . '/' . $id . '/couleurs.json', $fiche);
        atelier_ecrire($dossier . '/actuel.json', $fiche);
        couleurs_reindexer($dossier);
        return ['ok' => true, 'fiche' => couleurs_sans_contenu($fiche)];
    } finally {
        flock($verrou, LOCK_UN);
        fclose($verrou);
    }
}

// index.json : l'historique, le plus récent d'abord. Garde les COULEURS_GARDER dernières versions, puis la dernière de
// chaque jour ; les autres sont effacées.
function couleurs_reindexer(string $dossier): array
{
    $fiches = [];
    foreach (glob($dossier . '/*/couleurs.json') ?: [] as $f) {
        $fiche = json_decode((string) file_get_contents($f), true);
        if (is_array($fiche) && is_int($fiche['version'] ?? null)) {
            $fiches[] = ['fichier' => $f, 'fiche' => couleurs_sans_contenu($fiche)];
        }
    }
    usort($fiches, static fn(array $a, array $b): int => $b['fiche']['version'] <=> $a['fiche']['version']);
    $gardees = [];
    $jours = [];
    foreach ($fiches as $i => $f) {
        $jour = substr((string) $f['fiche']['date'], 0, 10);
        if ($i < COULEURS_GARDER || !isset($jours[$jour])) {
            $gardees[] = $f['fiche'];
        } else {
            @unlink($f['fichier']);
            @rmdir(dirname($f['fichier']));
        }
        $jours[$jour] = true;
    }
    $index = ['version' => 1, 'historique' => $gardees];
    atelier_ecrire($dossier . '/index.json', $index);
    return $index;
}
