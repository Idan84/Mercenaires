<?php
// Blood & Wages — enregistrer les couleurs des cultures depuis la Design Lab (Charte → Couleurs des cultures ;
// Idan, 2026-12-26). Range une nouvelle version sur Hostinger dans media/couleurs-cultures/
// (prototype-web/api/lib/couleurs.php) ; le jeu la lit au démarrage (media/couleurs-cultures/actuel.json).
// POST JSON : {"version": <numéro de la version de départ, 0 s'il n'y en a pas>, "couleurs": {"elfes-noirs": "#5b2463", …},
// "hud": {"empire-de-la-nuit-blanche": {"style": "perso", "texte": "#16334c", "fond": "#446880", "chiffres": "#ffffff"}, …},
// "cuirs": {"elfes-noirs": {"taille": 120, "voile": "#0c0210", "opacite": 30}, …}, "note": "…"} ; « hud » et « cuirs »
// sont facultatifs. Réponse JSON : {"ok":true,"fiche":{…}} ; {"ok":false,"conflit":true,
// "actuel":{…}} si une autre version a été enregistrée entre-temps (409) ; {"ok":false,"erreur":"…"} sinon.
//
// Sécurité : comme design/api/atelier.php (mêmes gardes : Design Lab protégée par mot de passe, en-tête X-Depot, origine
// du site) ; le corps est limité en taille, les cultures sont celles de la table et les couleurs au format #rrggbb.

declare(strict_types=1);

require dirname(__DIR__, 2) . '/api/lib/depots.php';
require dirname(__DIR__, 2) . '/api/lib/couleurs.php';
$site = dirname(__DIR__, 2);
depot_garder($site);

try {
    $corps = (string) file_get_contents('php://input', false, null, 0, COULEURS_MAX_OCTETS + 1);
    if (strlen($corps) > COULEURS_MAX_OCTETS) {
        depot_repondre(413, ['ok' => false, 'erreur' => 'Demande trop lourde.']);
    }
    $demande = json_decode($corps, true);
    if (!is_array($demande) || !is_int($demande['version'] ?? null) || $demande['version'] < 0) {
        depot_repondre(400, ['ok' => false, 'erreur' => 'Demande illisible (JSON avec un numéro de version attendu).']);
    }
    $cles = couleurs_cles($site);
    $couleurs = $demande['couleurs'] ?? null;
    $hud = $demande['hud'] ?? [];
    $cuirs = $demande['cuirs'] ?? [];
    $erreur = couleurs_verifier($couleurs, $cles) ?? couleurs_verifier_hud($hud, $cles) ?? couleurs_verifier_cuirs($cuirs, $cles);
    if ($erreur !== null) {
        depot_repondre(400, ['ok' => false, 'erreur' => $erreur]);
    }
    $resultat = couleurs_enregistrer(couleurs_dossier($site . '/media'), couleurs_normaliser($couleurs, $cles),
        $demande['version'], mb_substr(trim((string) ($demande['note'] ?? '')), 0, 500),
        (string) ($_SERVER['REMOTE_USER'] ?? $_SERVER['PHP_AUTH_USER'] ?? ''), couleurs_normaliser_hud($hud, $cles),
        couleurs_normaliser_cuirs($cuirs, $cles));
    if (!$resultat['ok']) {
        depot_repondre(409, ['ok' => false, 'conflit' => true, 'actuel' => $resultat['actuel'],
            'erreur' => 'Les couleurs ont été modifiées ailleurs entre-temps.']);
    }
    depot_repondre(200, ['ok' => true, 'fiche' => $resultat['fiche']]);
} catch (Throwable $e) {
    depot_repondre(500, ['ok' => false, 'erreur' => $e->getMessage()]);
}
