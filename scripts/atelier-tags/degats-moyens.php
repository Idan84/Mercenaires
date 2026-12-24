<?php
// Blood & Wages — passer l'atelier des tags aux « dégâts moyens » (Idan, 2026-12-24 : la Puissance ne sert plus au
// combat ; « Je la remplace par les dégâts moyens ? » : « Euh oui... » ; « OK » ; doc 20, « Les dégâts moyens »).
// Une migration à lancer une fois, sur le serveur, par JCH, APRÈS la mise en ligne du code qui connaît les nouvelles
// variables (game-core/tag-engine.js : contact.degats, contact.degats_charge, contact.degats_plates,
// contact.degats_ecailles) : sinon le jeu en ligne refuse ces calculs (« variable inconnue »).
//
// Usage : php degats-moyens.php <dossier du site> [--enregistrer]
//   <dossier du site> : celui qui contient api/lib/atelier.php et media/atelier/.
//   Sans --enregistrer : un essai, rien n'est écrit ; il dit ce qui changerait.
//   Avec --enregistrer : une nouvelle version de l'atelier, partie de la dernière (historique et index compris, comme
//   l'enregistrement du Design Lab : design/api/atelier.php).
// Il ajoute 7 constantes, change les 7 tests du corps à corps et retire la puissance des deux tests du Tireur (Idan,
// 2026-12-24 : « Sans condition de puissance ») ; il s'arrête sans rien écrire si un calcul n'est plus celui attendu
// (Idan l'a modifié entre-temps).

declare(strict_types=1);

$site = rtrim((string) ($argv[1] ?? ''), '/');
$enregistrer = in_array('--enregistrer', $argv, true);
if ($site === '' || !is_file($site . '/api/lib/atelier.php')) {
    fwrite(STDERR, "Usage : php degats-moyens.php <dossier du site> [--enregistrer]\n");
    exit(1);
}
require $site . '/api/lib/atelier.php';

$dossier = atelier_dossier($site . '/media');
$actuel = atelier_actuel($dossier);
if ($actuel === null) {
    fwrite(STDERR, "Pas d'atelier dans media/atelier/actuel.json.\n");
    exit(1);
}
$doc = $actuel['doc'];
echo 'Atelier en ligne : version ' . $actuel['version'] . ' (' . ($actuel['date'] ?? '?') . ")\n";

$note = 'Seuil proposé pour garder à peu près les mêmes mercenaires que l\'ancien (1 500 recrues générées, 1 à 8 étoiles), à équilibrer '
    . '(JC, 2026-12-24 ; doc 20, « Les dégâts moyens »).';
$constantes = [
    ['c-base-degats-contact', 'base dégâts contact', 27, 'CAC : dégâts moyens d\'un coup au contact (contact.degats) au-dessus de cette base + contact par étoile × étoiles. Remplace la puissance au contact. '],
    ['c-base-degats-charge', 'base dégâts charge', 70, 'Spécialiste de la charge : dégâts moyens d\'un coup de charge à pleine course (contact.degats_charge) au-dessus de cette base + contact par étoile × étoiles. Remplace la force de charge. '],
    ['c-base-degats-charge-leg', 'base dégâts charge légendaire', 210, 'Charge légendaire : dégâts moyens d\'un coup de charge au-dessus de cette base + contact par étoile × étoiles. '],
    ['c-base-degats-ouvre-boite', 'base dégâts ouvre-boîte', 10, 'Ouvre-boîte : dégâts moyens d\'un coup contre l\'armure de plates (contact.degats_plates) au-dessus de cette base + contact par étoile × étoiles (avec un fléau : − réduction fléau). Remplace la percée contre les plates. '],
    ['c-base-degats-ouvre-boite-pro', 'base dégâts ouvre-boîte pro', 75, 'Ouvre-boîte professionnel : dégâts moyens d\'un coup contre les plates au-dessus de cette base + contact par étoile × étoiles. '],
    ['c-base-degats-ecailleur', 'base dégâts écailleur', 18, 'Écailleur : dégâts moyens d\'un coup contre l\'armure d\'écailles (contact.degats_ecailles) au-dessus de cette base + contact par étoile × étoiles. Remplace la percée contre les écailles. '],
    ['c-base-degats-ecailleur-pro', 'base dégâts écailleur pro', 90, 'Écailleur professionnel : dégâts moyens d\'un coup contre les écailles au-dessus de cette base + contact par étoile × étoiles. '],
];

// Les tests : [ancien morceau du calcul, nouveau morceau] (chaque ancien morceau doit y être une seule fois), puis la
// nouvelle formule (le texte lisible).
$tests = [
    // Le Tireur (Idan, 2026-12-24 : « Sans condition de puissance ») : la Précision et la Dextérité + Vitesse suffisent ;
    // ce sont l'arme et son sous-tag (Archer, Frondeur…) qui disent les dégâts.
    't-tir-1' => [[[' et tir.puissance > base_tir_rang_1 + tir_par_etoile * compagnie.etoiles', '']],
        'Avec son arme de tir la plus efficace (hors pistolet) : Précision et Dextérité + Vitesse (équipement compris) > 60 + étoiles de la compagnie × 10 (Idan, 2026-11-22 ; sans la Puissance au tir depuis le 2026-12-24).'],
    't-tir-2' => [[[' et tir.puissance > base_tir_rang_2 + tir_par_etoile * compagnie.etoiles', '']],
        'Précision et Dextérité + Vitesse > 100 + étoiles × 10 (sans la Puissance au tir depuis le 2026-12-24). Les rangs 3 demandent le rang 2 (Idan, 2026-11-22).'],
    't-cac' => [[['contact.puissance > base_contact + contact_par_etoile * compagnie.etoiles',
        'contact.degats > base_degats_contact + contact_par_etoile * compagnie.etoiles']],
        'Une arme de contact en main ; dégâts moyens d\'un coup au contact au-dessus de 27 + 10 × étoiles (2026-12-24 : ils remplacent la puissance au contact) et précision au contact (Dextérité + 1/5 des maîtrises, de la Perception et de la Vitesse) au-dessus de 60 + 10 × étoiles de la compagnie.'],
    't-cac-charge' => [[['contact.force_charge > base_charge + contact_par_etoile * compagnie.etoiles',
        'contact.degats_charge > base_degats_charge + contact_par_etoile * compagnie.etoiles']],
        'Dégâts moyens d\'un coup de charge à pleine course (monture et charge aérienne comprises) au-dessus de 70 + 10 × étoiles (2026-12-24 : ils remplacent la force de charge), avec une arme de bonus de charge 2 au moins. Et plus de 5 PM (cases de déplacement).'],
    't-cac-charge-legendaire' => [[['contact.force_charge > base_charge_legendaire + contact_par_etoile * compagnie.etoiles',
        'contact.degats_charge > base_degats_charge_legendaire + contact_par_etoile * compagnie.etoiles']],
        'Dégâts moyens d\'un coup de charge au-dessus de 210 + 10 × étoiles (2026-12-24).'],
    't-cac-ouvre-boite' => [[['contact.percee_plates > base_ouvre_boite + contact_par_etoile * compagnie.etoiles',
        'contact.degats_plates > base_degats_ouvre_boite + contact_par_etoile * compagnie.etoiles'],
        ['contact.percee_plates > base_ouvre_boite - reduction_fleau + contact_par_etoile * compagnie.etoiles',
        'contact.degats_plates > base_degats_ouvre_boite - reduction_fleau + contact_par_etoile * compagnie.etoiles']],
        'Dégâts moyens d\'un coup contre les plates au-dessus de 10 + 10 × étoiles ; ou, avec un fléau d\'armes en main, 30 de moins (2026-12-24 : ils remplacent la percée).'],
    't-cac-ouvre-boite-pro' => [[['contact.percee_plates > base_ouvre_boite_pro + contact_par_etoile * compagnie.etoiles',
        'contact.degats_plates > base_degats_ouvre_boite_pro + contact_par_etoile * compagnie.etoiles'],
        ['contact.percee_plates > base_ouvre_boite_pro - reduction_fleau + contact_par_etoile * compagnie.etoiles',
        'contact.degats_plates > base_degats_ouvre_boite_pro - reduction_fleau + contact_par_etoile * compagnie.etoiles']],
        'Dégâts moyens d\'un coup contre les plates au-dessus de 75 + 10 × étoiles ; ou, avec un fléau d\'armes, 30 de moins (2026-12-24).'],
    't-cac-ecailleur' => [[['contact.percee_ecailles > base_ecailleur + contact_par_etoile * compagnie.etoiles',
        'contact.degats_ecailles > base_degats_ecailleur + contact_par_etoile * compagnie.etoiles']],
        'Dégâts moyens d\'un coup contre les écailles au-dessus de 18 + 10 × étoiles (2026-12-24 : ils remplacent la percée).'],
    't-cac-ecailleur-pro' => [[['contact.percee_ecailles > base_ecailleur_pro + contact_par_etoile * compagnie.etoiles',
        'contact.degats_ecailles > base_degats_ecailleur_pro + contact_par_etoile * compagnie.etoiles']],
        'Dégâts moyens d\'un coup contre les écailles au-dessus de 90 + 10 × étoiles (2026-12-24).'],
];

$erreurs = [];
$noms = array_map(static fn(array $c): string => (string) $c['nom'], $doc['constantes']);
$ids = array_map(static fn(array $c): string => (string) $c['id'], $doc['constantes']);
foreach ($constantes as [$id, $nom, $valeur, $texte]) {
    if (in_array($nom, $noms, true)) {
        echo "Constante déjà là, laissée telle quelle : $nom\n";
        continue;
    }
    if (in_array($id, $ids, true)) {
        $erreurs[] = "Identifiant de constante déjà pris : $id";
        continue;
    }
    $doc['constantes'][] = ['id' => $id, 'nom' => $nom, 'valeur' => $valeur, 'note' => $texte . $note];
    echo "+ constante « $nom » = $valeur\n";
}
foreach ($tests as $id => [$morceaux, $formule]) {
    $i = null;
    foreach ($doc['tests'] as $k => $t) {
        if ($t['id'] === $id) {
            $i = $k;
        }
    }
    if ($i === null) {
        $erreurs[] = "Test introuvable : $id";
        continue;
    }
    $calcul = (string) $doc['tests'][$i]['calcul'];
    foreach ($morceaux as [$ancien, $nouveau]) {
        if (substr_count($calcul, $ancien) !== 1) {
            $erreurs[] = "$id : le calcul n'est plus celui attendu (« $ancien » absent ou en double). Calcul actuel : $calcul";
            continue 2;
        }
        $calcul = str_replace($ancien, $nouveau, $calcul);
    }
    $doc['tests'][$i]['calcul'] = $calcul;
    $doc['tests'][$i]['formule'] = $formule;
    echo "~ test $id : $calcul\n";
}
if ($erreurs) {
    fwrite(STDERR, "Rien n'est écrit :\n- " . implode("\n- ", $erreurs) . "\n");
    exit(2);
}
$erreur = atelier_verifier($doc);
if ($erreur !== null) {
    fwrite(STDERR, "Rien n'est écrit : l'atelier modifié ne passe pas la vérification : $erreur\n");
    exit(3);
}
if (!$enregistrer) {
    echo "Essai : tout est prêt, rien n'est écrit. Relancer avec --enregistrer.\n";
    exit(0);
}
$resultat = atelier_enregistrer($dossier, $doc, (int) $actuel['version'],
    'Dégâts moyens au corps à corps à la place de la puissance, des percées et de la force de charge ; Tireur sans puissance (JC, 2026-12-24 ; doc 20).', 'JCH');
if (!$resultat['ok']) {
    fwrite(STDERR, "Rien n'est écrit : l'atelier a été enregistré ailleurs entre-temps (version " . ($resultat['actuel']['version'] ?? '?') . "). Relancer l'essai.\n");
    exit(4);
}
echo 'Enregistré : version ' . $resultat['fiche']['version'] . ' (' . $resultat['fiche']['id'] . ")\n";
