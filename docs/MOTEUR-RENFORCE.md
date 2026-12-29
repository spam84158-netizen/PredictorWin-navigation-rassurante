# PredictorWin — Documentation du moteur renforcé

## 1. Résumé des améliorations effectuées

- **Rebranchement des tours réels (`CrashModule`)** : la saisie manuelle, l'import en masse et le mode simulation explicitement balisé sont de nouveau connectés sur Lucky Jet, Aviator, JetX et Spaceman.
- **Import robuste (`src/lib/engine/import.ts`)** : accepte texte libre, CSV horodaté (`multiplier;timestamp`) et JSON structuré (`{ rounds: [{ value, at }] }`) avec comptage des rejets.
- **Moteur Crash enrichi (`src/lib/engine/crash.ts`)** :
  - Contrôles qualité (`dataQuality.status` : `empty | insufficient | partial | ready` + avertissements explicites).
  - Séparation heure / minute / seconde (`startClock`, `midClock`, `endClock`) + cote cible.
  - Distribution observée vs théorique RTP par tranches.
  - Tendance sur les 20 derniers tours (`hausse | baisse | stable`).
  - Backtest chronologique hors échantillon : Brier score, Log-loss, taux prédit vs observé, erreur de calibration.
  - Mesure du temps de calcul (`processingMs`).
- **Mines & Towers (`src/lib/engine/ladder.ts`)** : ajout du risque marginal, de la volatilité par palier, du gain net et de `minesCellProbability`. Aucune position de piège n'est inventée.
- **Journal (`src/lib/engine/journal.ts`)** : ajout de la médiane, des quartiles (Q1/Q3), de la série gagnante, de la moyenne des 20 derniers tours et du temps de calcul.
- **Vérification cryptographique (`src/lib/engine/provably-fair.ts`)** : recomputation déterministe des tours déjà terminés (Spribe Aviator SHA-512, Aviator Studio SHA-512, HMAC-SHA256 générique) et vérification SHA-256 du hash d'engagement.
- **Sources externes (`src/lib/engine/sources.ts` & `src/lib/external-data.functions.ts`)** :
  - **GameData365** (`https://api.gamedata365.com/v1/crash/history`) : adaptateur serveur prêt (nécessite `GAMEDATA365_API_KEY` dans `.env` serveur). Non testé en live faute de clé API.
  - **JetX Open Dataset** (`https://jetxtracker.com/api/v1/game.json`, CC BY 4.0) : gratuit, sans clé, statistiques agrégées quotidiennes.
  - **Serveur Python FastAPI** (`python-engine/app.py`) : optionnel, configurable via `PYTHON_ENGINE_URL` (+ `PYTHON_ENGINE_TOKEN`).

## 2. Configuration des secrets (serveur uniquement)

Ajoutez dans votre `.env` local ou dans les variables d'environnement de votre hébergeur (jamais avec le préfixe `VITE_`) :

```env
GAMEDATA365_API_KEY=
PYTHON_ENGINE_URL=
PYTHON_ENGINE_TOKEN=
```

## 3. Ce qui a été vérifié vs non vérifié

- **Vérifié** : syntaxe Python (`py_compile`), tests unitaires TypeScript des moteurs (crash, import, Mines, Towers, Journal, provably fair), conservation intacte des migrations SQL et des pages existantes.
- **Non vérifié en live** : appel API GameData365 (aucune clé fournie), exécution FastAPI complète (bibliothèques `fastapi`/`pydantic` non préinstallées dans ce sandbox).

## Moteur avancé (v2)

Nouveau module `src/lib/engine/advanced.ts`, affiché dans le panneau « Moteur avancé » du module Crash (`advanced-panel.tsx`).

| Analyse | Ce qu'elle mesure |
| --- | --- |
| Ljung-Box (10 lags) | Dépendance entre tours successifs sur plusieurs décalages |
| Khi-deux d'ajustement | Écart entre la distribution observée et le modèle P(X ≥ x) = RTP / x |
| RTP réel + bootstrap 95 % | RTP estimé depuis les données, comparé au RTP annoncé |
| CUSUM bilatéral | Ruptures de régime (changement de jeu, de serveur, sources mélangées). 0 fausse alerte sur 100 000 tours simulés |
| Séries | Record sous la cote vs record attendu ; la probabilité du tour suivant reste constante |
| Espérance + Kelly | Gain moyen par unité misée pour 1,2× à 10× ; Kelly = 0 si l'espérance est négative |
| Backtest | Rejoue mise fixe, mise partagée ou martingale sur l'historique réel |
| Monte Carlo | 2 000 × 200 tours : ruine, probabilité de finir en gain, percentiles de bankroll |

Provably fair : `verifyHashChain` (chaîne SHA-256 de type Bustabit) et `bustabitStyleCrash` (variante à confirmer auprès de l'opérateur).

Python : `POST /api/v1/analyze/advanced` et `POST /api/v1/verify/hash-chain`.

Verdicts : `conforme` (aucun motif exploitable), `anomalie` (données ou jeu à investiguer), `insuffisant` (< 50 tours).

## Optimiseur de session et garde-fous (v3)

Module `src/lib/engine/optimizer.ts`, panneau « Optimiseur de session » du module Crash (`optimizer-panel.tsx`).

- `optimizeSession` : Monte Carlo sur 39 méthodes (7 cotes × 5 tailles de mise, coup unique, mise audacieuse à 2×, 3× ou 5×). Classe les méthodes par probabilité d'atteindre l'objectif avant le plancher et donne aussi l'option la plus prudente. Utilise l'historique réel (bootstrap) dès 50 tours.
- Plafond théorique (borne de Doob en jeu équitable) : (bankroll − plancher) / (objectif − plancher).
- `guardSession` : stop-loss, prise de gain, nombre maximal de mises, durée maximale, détection de poursuite des pertes, mises trop grosses, rythme trop rapide.
- `compareSources` : classe plusieurs jeux ou sites par RTP mesuré avec intervalle bootstrap.

Résultat clé (RTP de 97 %, 100 → 150, plancher 50) : la mise audacieuse est proche du plafond, alors que les petites mises répétées n'atteignent presque jamais l'objectif.
