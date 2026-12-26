<?php
// Blood & Wages — les couleurs des cultures réglées dans la Design Lab (Charte → Couleurs des cultures ; Idan, 2026-12-26 :
// « On garde uniquement la partie réglage des couleurs dans le design lab »). Rangées sur Hostinger, dans
// media/couleurs-cultures/, comme l'atelier des tags (atelier.php) :
// - actuel.json : la dernière version, lue par le jeu (reference-data.js, loadCultureColors) et par la Design Lab ;
// - <id>/couleurs.json : chaque version enregistrée (l'historique, pour ne jamais perdre le fil) ;
// - index.json : l'historique, le plus récent d'abord.
// Une couleur #rrggbb par culture, pour les seules cultures de data/culture-colors.json ; une culture absente garde la
// couleur du dépôt. Et le style du HUD (Idan, 2026-12-26 : « on peut mettre en place à coté des couleurs de cultures une
// option HUD ? ») : sombre, doré ou personnalisé (trois couleurs : le nom et la date, le fond des compteurs, leurs
// chiffres) ; une culture absente garde le style du jeu. Et le cuir (Idan, 2026-12-26 : « Taille du cuir. Voile sur le
// cuir. et couleur qui va teinter les cuirs de la culture ») : sa taille (25 à 400 %), la couleur de son voile et son
// opacité (0 à 100 %) ; une culture absente garde le réglage par défaut (prototype-web/culture-cuirs.js). Une version
// n'est enregistrée que sur la dernière (numéro attendu) : deux onglets ne s'écrasent pas.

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

const COULEURS_HUD_STYLES = ['sombre', 'dore', 'perso'];
const COULEURS_HUD_CHAMPS = ['texte', 'fond', 'chiffres'];

// null si les réglages du HUD sont acceptables (un objet clé de culture → {style, et pour « perso » texte, fond,
// chiffres en #rrggbb}), sinon la raison.
function couleurs_verifier_hud(mixed $hud, array $cles): ?string
{
    if (!is_array($hud) || ($hud !== [] && atelier_est_liste($hud))) {
        return 'HUD illisible : un objet « culture → réglage » est attendu.';
    }
    foreach ($hud as $cle => $reglage) {
        if (!in_array($cle, $cles, true)) {
            return 'Culture inconnue : ' . mb_substr((string) $cle, 0, 60) . '.';
        }
        if (!is_array($reglage) || !in_array($reglage['style'] ?? null, COULEURS_HUD_STYLES, true)) {
            return 'Style du HUD illisible pour ' . $cle . ' : sombre, dore ou perso.';
        }
        foreach (array_keys($reglage) as $champ) {
            if ($champ !== 'style' && !in_array($champ, COULEURS_HUD_CHAMPS, true)) {
                return 'Champ inconnu dans le HUD de ' . $cle . '.';
            }
        }
        if ($reglage['style'] === 'perso') {
            foreach (COULEURS_HUD_CHAMPS as $champ) {
                if (!is_string($reglage[$champ] ?? null) || preg_match('/^#[0-9a-fA-F]{6}$/', $reglage[$champ]) !== 1) {
                    return 'Couleur du HUD illisible pour ' . $cle . ' (' . $champ . ') : #rrggbb attendu.';
                }
            }
        }
    }
    return null;
}

// null si les réglages du cuir sont acceptables (un objet clé de culture → {taille, voile, opacite}), sinon la raison.
function couleurs_verifier_cuirs(mixed $cuirs, array $cles): ?string
{
    if (!is_array($cuirs) || ($cuirs !== [] && atelier_est_liste($cuirs))) {
        return 'Cuirs illisibles : un objet « culture → réglage » est attendu.';
    }
    foreach ($cuirs as $cle => $reglage) {
        if (!in_array($cle, $cles, true)) {
            return 'Culture inconnue : ' . mb_substr((string) $cle, 0, 60) . '.';
        }
        if (!is_array($reglage) || array_diff(array_keys($reglage), ['taille', 'voile', 'opacite']) !== []) {
            return 'Cuir illisible pour ' . $cle . ' : taille, voile et opacite attendus.';
        }
        $taille = $reglage['taille'] ?? null;
        $opacite = $reglage['opacite'] ?? null;
        if (!is_int($taille) || $taille < 25 || $taille > 400) {
            return 'Taille du cuir illisible pour ' . $cle . ' : de 25 à 400 %.';
        }
        if (!is_string($reglage['voile'] ?? null) || preg_match('/^#[0-9a-fA-F]{6}$/', $reglage['voile']) !== 1) {
            return 'Voile du cuir illisible pour ' . $cle . ' : #rrggbb attendu.';
        }
        if (!is_int($opacite) || $opacite < 0 || $opacite > 100) {
            return 'Opacité du voile illisible pour ' . $cle . ' : de 0 à 100 %.';
        }
    }
    return null;
}

// Les réglages du cuir rangés : dans l'ordre de la table, le voile en minuscules.
function couleurs_normaliser_cuirs(array $cuirs, array $cles): array
{
    $propres = [];
    foreach ($cles as $cle) {
        if (isset($cuirs[$cle])) {
            $propres[$cle] = ['taille' => $cuirs[$cle]['taille'], 'voile' => strtolower($cuirs[$cle]['voile']),
                'opacite' => $cuirs[$cle]['opacite']];
        }
    }
    return $propres;
}

// Les réglages du HUD rangés : dans l'ordre de la table ; les trois couleurs, en minuscules, pour « perso » seulement.
function couleurs_normaliser_hud(array $hud, array $cles): array
{
    $propres = [];
    foreach ($cles as $cle) {
        if (!isset($hud[$cle])) {
            continue;
        }
        $reglage = ['style' => $hud[$cle]['style']];
        if ($reglage['style'] === 'perso') {
            foreach (COULEURS_HUD_CHAMPS as $champ) {
                $reglage[$champ] = strtolower($hud[$cle][$champ]);
            }
        }
        $propres[$cle] = $reglage;
    }
    return $propres;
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
    $compte = static fn(mixed $v): int => is_array($v) || is_object($v) ? count((array) $v) : 0;
    $fiche['cultures'] = $compte($fiche['couleurs'] ?? null);
    $fiche['huds'] = $compte($fiche['hud'] ?? null);
    $fiche['cuirs'] = $compte($fiche['cuirs'] ?? null);
    unset($fiche['couleurs'], $fiche['hud']);
    return $fiche;
}

// Enregistre une nouvelle version, si la demande part de la dernière ($attendue : son numéro, 0 s'il n'y en a pas).
// Renvoie ['ok' => true, 'fiche' => …] ou ['ok' => false, 'actuel' => la dernière version (sans les couleurs)].
function couleurs_enregistrer(string $dossier, array $couleurs, int $attendue, string $note, string $auteur, array $hud = [],
    array $cuirs = []): array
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
            'hud' => (object) array_map(static fn(array $r): object => (object) $r, $hud),
            'cuirs' => (object) array_map(static fn(array $r): object => (object) $r, $cuirs),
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
