# Recherche technique et protocole de validation — PredictorWin

État de la recherche : 29 décembre 2026. Ce document sépare les faits vérifiables, les hypothèses de modélisation et les informations qui restent à obtenir auprès du fournisseur. Une page commerciale ou une vidéo n'est pas une preuve cryptographique.

## Conclusions transversales

1. **Provably Fair ne signifie pas prédictible.** Un schéma commit/reveal publie avant la manche un engagement (souvent SHA-256 du server seed), puis révèle le seed après rotation/fin. Le client seed et le nonce identifient l'entrée du tour. Cela permet de recalculer un résultat passé ; cela ne révèle pas le seed secret futur.
2. **Un test statistique ne certifie pas un RNG cryptographique.** NIST SP 800-22 avertit que des tests statistiques ne remplacent pas la cryptanalyse. En 2022, NIST a explicitement décidé de réviser SP 800-22 pour rejeter son utilisation comme méthode d'évaluation des RNG cryptographiques.
3. **Aucune vulnérabilité exploitable propre à l'un des huit jeux n'a été confirmée par les sources consultées.** Aucun contournement, accès anticipé au seed, endpoint secret ou défaut reproductible n'est retenu. Les affirmations de « signaux », bots ou cases sûres sans preuve sont exclues.
4. Les statistiques de résultats passés peuvent décrire une distribution ou signaler une anomalie. Pour des manches indépendantes, elles ne rendent pas le prochain résultat prévisible. Une anomalie doit être reproduite sur un échantillon indépendant, corrigée des tests multiples, puis confirmée par une source de données vérifiée.

## Jeux : mécanismes et modèles admissibles

### 1. Lucky Jet — 1win Games

- La fiche 1win consultée présente Lucky Jet comme un jeu Crash de 1win Games : multiplicateur croissant, encaissement avant la fin du tour, deux mises et auto-cashout. La même fiche indique « Provably Fair » et décrit un hash d'engagement affiché avant le tour, puis un salt disponible dans l'historique ; elle ne publie toutefois pas l'algorithme complet nécessaire pour reproduire indépendamment le résultat. Les fiches secondaires consultées divergent entre 97 % et 97,5 % de RTP ; le registre conserve 97 % comme hypothèse de calcul, à confirmer dans l'écran d'information de la version active.
- Modèle admissible : distribution de survie du multiplicateur, taux de tours atteignant des seuils, intervalles de Wilson, calibration walk-forward et comparaison à un modèle théorique **uniquement si le RTP et la formule exacte de cette version sont confirmés**.
- Non démontré : formule publique de génération cryptographique, accès anticipé au résultat ou biais exploitable.
- Décision : ne pas appliquer par défaut la formule d'Aviator/Spribe ou une formule générique Bustabit à Lucky Jet. Obtenir les paramètres et l'écran de vérification propres à la version 1win avant de calculer une probabilité théorique fournisseur.

Source : [fiche officielle 1win — Lucky Jet](https://1win.com/uz/casino/play/v_1winGames%3ALuckyJet).

### 2. Aviator — SPRIBE

- Les règles de jeu Aviator retrouvées décrivent des résultats « Provably Fair » consultables dans l'historique et les paramètres du jeu.
- Un schéma de vérification doit reproduire exactement la version du fournisseur : engagement du server seed, liste et ordre des client seeds, encodage, hash, nonce, extraction des bits et arrondi du multiplicateur. Une formule qui ressemble à une variante publique n'est pas suffisante.
- Modèle admissible : vérificateur cryptographique de manches passées, puis tests de distribution et d'indépendance sur des résultats vérifiés. Les tests doivent utiliser des séquences chronologiques distinctes pour réglage et évaluation.
- Non démontré : prédiction du prochain tour à partir de l'historique ou faiblesse cryptographique.

Sources : [règles de jeu Aviator (PDF)](https://cdn-sp.kertn.net/assets/cms/App_Data/FM/603/GameRules/Spribe/GamerulesEN/Aviator.pdf); [NIST SP 800-22 Rev. 1a](https://www.nist.gov/publications/statistical-test-suite-random-and-pseudorandom-number-generators-cryptographic).

### 3. JetX — SmartSoft

- Les règles de JetX retrouvées indiquent un jeu Crash où le résultat s'arrête à un multiplicateur prédéterminé, sans influence de la vitesse ou de l'habileté du joueur. Le document consulté indique un RTP variant de 96,7 % à 98,8 % selon les paramètres/version.
- Modèle admissible : analyse de survie Crash avec RTP correspondant exactement à la configuration active, plafonds et règles d'arrondi inclus ; comparaison au modèle indépendant de référence.
- Non démontré : algorithme public de seed/nonce ou vulnérabilité propre à JetX. Le RTP variable interdit de figer arbitrairement 97 % sans preuve de la configuration active.

Source : [règles SmartSoft distribuées par Sunbet (PDF)](https://www.sunbet.co.za/content/dam/sunbet/deposit/SmartSoft-Game-Rules-min.pdf).

### 4. Spaceman — Pragmatic Play

- Pragmatic Play décrit Spaceman comme un jeu Crash : multiplicateur croissant, encaissement avant l'arrêt, auto-cashout et historique/statistiques. Les règles publiées précisent que la valeur finale est prédéterminée aléatoirement et que le choix du joueur n'affecte pas le résultat. Les règles de jeu consultées indiquent un RTP théorique de 95,50 % ; c'est la valeur désormais utilisée dans le registre PredictorWin.
- Modèle admissible : distribution de survie et analyse du retour mesuré, en tenant compte du cashout partiel 50 %, du plafond et du RTP de la version effectivement distribuée.
- Non démontré : un signal temporel ou visuel permettant de connaître le point de crash avant sa publication.

Sources : [Pragmatic Play — Spaceman](https://www.pragmaticplay.com/en/games/spaceman/); [règles Spaceman (PDF, RTP 95,50 %)](https://cdn-sp.kertn.net/assets/cms/App_Data/20e8c524-e223-48de-9382-7401c87cd065/PDFs/GameRules/Pragmatic/GamerulesEN/SpacemanEN.pdf).

### 5. Mines — 1win Games

- La fiche 1win consultée pour Mines Classic décrit une grille 5 × 5 et les réglages 1, 3, 5 ou 7 mines. Une autre page 1win intitulée Mines+ décrit une autre variante avec des paramètres de 1 à 24 mines. Ces deux versions ne doivent pas être confondues.
- Sous l'hypothèse explicite d'un placement uniforme de m mines parmi 25 cases, la probabilité que k cases choisies sans remise soient toutes sûres est :
  `C(25-m,k) / C(25,k)`.
- Après avoir révélé s cases sûres, la probabilité conditionnelle d'une case sûre est `(25-m-s)/(25-s)`. Toutes les cases encore fermées restent symétriques ; aucun coin, motif ou numéro n'est privilégié.
- Modèle admissible : calcul combinatoire exact, puis évaluation d'un éventuel biais seulement avec des dispositions complètes, post-manche, vérifiées cryptographiquement et collectées indépendamment.
- Non démontré : case sûre prédictible, faille du RNG ou classement spatial fiable à partir de captures ordinaires.

Sources : [1win — catalogue 1win Games, Mines Classic 5×5 et choix 1/3/5/7](https://1win.com/ja/casino/play/v_1winGames%3ASpeednCash); [1win — Mines+](https://1win.io/casino/play/v_pragmatic%3Amines).

### 6. Towers — version fournisseur à identifier

- La fiche publique 1win consultée décrit bien « Towers » comme une montée par étages avec une case à choisir sur chaque niveau. Elle ne précise toutefois pas le nombre exact de colonnes, de cases sûres, de niveaux, ni le RTP de la configuration du compte. Il ne faut pas confondre ce jeu avec « Tower Rush » de Galaxsys, qui est un produit distinct.
- Modèle admissible après identification : si chaque étage a c cases dont s sûres, indépendamment et uniformément, la survie jusqu'à n étages vaut `(s/c)^n`. Pour des paramètres variables, multiplier les probabilités conditionnelles étage par étage.
- Décision : aucun RTP ou preset ne doit être présenté comme officiel tant que l'écran de règles du fournisseur utilisé dans le compte 1win n'a pas été vérifié. Les presets actuels de PredictorWin sont des hypothèses de calcul, pas des données confirmées de la table.

Source : [1win — description de Towers comme jeu à étages](https://1win.com/uz/casino/play/v_1wingames%3Apenalty). Produit distinct : [1win — catalogue Crash et Tower Rush de Galaxsys](https://1win.com/casino/fast-games/crash-games).

### 7. Instant Double — 1win Games

- Le catalogue officiel 1win décrit Instant Double comme un jeu de mises sur des secteurs colorés dans des manches partagées. Une analyse tierce décrit trois secteurs et des multiplicateurs par secteur ; ce détail doit être confirmé dans les règles intégrées à la version du compte avant de l'utiliser comme donnée de modèle.
- Modèle admissible : fréquences par couleur, intervalles de confiance multinomiaux, comparaison aux probabilités implicites des cotes, retour net mesuré et contrôle des changements de règles. Il faut enregistrer la couleur réellement sortie, les cotes exactes, la mise par secteur et l'horodatage de chaque manche.
- Non démontré : séquence cyclique, biais exploitable ou avantage prédictif de la couleur précédente.

Sources : [1win — description d'Instant Double comme secteurs colorés](https://1win.com/casino/play/v_1wingames%3Ablackjack); [TrueProb — revue indépendante à confirmer par les règles en jeu](https://www.trueprob.com/reviews/1win/instant-double).

### 8. Gates of Olympus — Pragmatic Play

- Pragmatic Play décrit un slot vidéo à six rouleaux et cinq rangées, mécanisme « Pay Anywhere », symboles gagnants qui disparaissent (Tumble), multiplicateurs aléatoires et tours gratuits. La version standard et Gates of Olympus 1000 sont deux produits distincts.
- La fiche 1win consultée annonce 94,50 % de RTP pour la version standard. Le registre de PredictorWin a été aligné sur cette valeur pour cette version, avec une note demandant de confirmer la variante active ; d'autres documents de règles peuvent décrire des variantes ou configurations différentes. Le RTP doit donc provenir de la fiche exacte de la version distribuée et ne pas être recopié depuis une version 1000 ou un autre opérateur.
- Modèle admissible : analyse descriptive des retours par spin, distribution des gains, fréquence des bonus et volatilité ; test hors échantillon uniquement si le journal contient les spins complets et la configuration du jeu. Le modèle ne doit pas prétendre prévoir le prochain spin.
- Non démontré : stratégie de séquence, heure favorable ou prédiction fiable des symboles.

Sources : [Pragmatic Play — Gates of Olympus](https://www.pragmaticplay.com/en/games/gates-of-olympus/); [fiche 1win — RTP de Gates of Olympus](https://1win.com/fil/casino/play/v_pragmatic%3Agatesofolympus); [règles Gates of Olympus 1000 (PDF, variante distincte)](https://cdn.yesplay.bet/assets/documents/pragmatic-play-Gates-of-Olympus-1000-rules.pdf).

## Protocole statistique recommandé

### Qualité et provenance des données
- Enregistrer chaque observation avec : jeu, version/fournisseur, identifiant de manche si disponible, valeur ou résultat, heure UTC, source, auteur, référence de capture/fichier, statut de vérification et méthode de vérification.
- Séparer strictement les données manuelles, importées, simulées et cryptographiquement vérifiées. Ne jamais mélanger les simulations au jeu de données réel.
- Dédupliquer sur l'identifiant fournisseur ; à défaut, utiliser une clé d'import déterministe et signaler les collisions plutôt que supprimer silencieusement.

### Détection d'écarts
- Crash : taux de survie aux seuils préenregistrés, intervalles de Wilson, test de calibration, test de runs/autocorrélation, KS ou chi-deux avec classes attendues suffisantes.
- Mines/Towers : tests exacts de fréquences par cellule/étage uniquement après vérification du résultat complet et de la configuration. Ajuster les tests multiples (Holm ou Benjamini–Hochberg) ; une case isolée « significative » après 25 tests ne suffit pas.
- Instant Double : test multinomial/chi-deux des couleurs avec les probabilités nulles documentées, plus intervalle de confiance et contrôle des changements de version.
- Gates of Olympus : retour par spin et distributions de gains, en tenant compte du paytable, de la fonction Tumble, des free spins et de la configuration Ante/Bonus Buy. Ne pas inférer un biais de simples séries de pertes.

### Validation hors échantillon
- Découpage chronologique : période d'entraînement, période de validation, puis période de test final jamais utilisée pour le réglage.
- Comparer chaque modèle à une référence adaptée : probabilité fournisseur, fréquence globale/multinomiale ou calcul combinatoire exact.
- Mesurer Brier/log-loss pour les événements binaires, calibration et intervalles de confiance ; pour les montants, erreur absolue/quantile et retour net. Publier la taille de l'échantillon, l'intervalle de confiance et les résultats nuls.
- Définir à l'avance un seuil d'amélioration minimal et une correction des comparaisons multiples. Si le modèle ne bat pas la référence sur le jeu de test indépendant, ne pas le déployer comme prédictif.

### Limite NIST
NIST SP 800-22 est une suite de tests de séquences aléatoires, pas une méthode de prédiction ni un certificat d'intégrité. NIST a annoncé en 2022 que sa révision devait clarifier le rejet de son utilisation pour évaluer les RNG cryptographiques. Une vérification commit/reveal et un audit indépendant du fournisseur sont plus pertinents pour l'intégrité cryptographique.

Sources de référence : [NIST SP 800-22 Rev. 1a](https://csrc.nist.gov/pubs/sp/800/22/r1/upd1/final); [décision NIST de réviser SP 800-22](https://www.nist.gov/news-events/news/2022/04/decision-revise-nist-sp-800-22-rev-1a); [GLI-19 v4.0 — exigences sur seeds, nonce et documentation du Provably Fair RNG](https://gaminglabs.com/wp-content/uploads/2026/11/GLI-19-v4.0-Standards-for-Interactive-Gaming-Systems.pdf).

## État du code PredictorWin observé pendant cette revue

- Les quatre jeux Crash (Lucky Jet, Aviator, JetX, Spaceman) utilisent le même moteur de survie dans `crash.ts`. Ce partage peut être acceptable pour les calculs génériques, mais les paramètres, règles de plafond, RTP et vérificateurs doivent être propres à chaque fournisseur. Les RTP actuellement codés ne sont pas tous établis par une source de configuration active.
- Mines dispose d'un calcul combinatoire et d'un module 5 × 5 sans case mise en avant. La grille affichée est volontairement neutre ; aucun historique vérifié de dispositions Mines n'est présent dans la base.
- Towers utilise des probabilités par étage, mais les presets ne sont pas encore prouvés comme correspondant à la table exacte de l'utilisateur.
- Instant Double et Gates of Olympus sont tous deux dirigés vers le module de journal générique. Ce n'est pas encore un moteur de jeu complet propre à chacun. Le journal stocke actuellement une valeur de retour simple, insuffisante pour reconstruire les spins Gates (symboles, cascades, free spins) ou les secteurs/cotes d'Instant Double.
- Les historiques actuels de production au moment de la revue contenaient 2 tours de jeu (Lucky Jet manuels), aucune manche Mines et aucune observation complète Towers, Instant Double ou Gates of Olympus. L'évaluation hors échantillon des huit moteurs n'est donc pas possible à ce stade.

**Décision de sécurité :** tant que les entrées vérifiées et les paramètres propres à chaque version ne sont pas disponibles, l'application doit afficher des probabilités théoriques et des statistiques descriptives, pas des cases sûres, des horaires garantis ou des prédictions de gain.
