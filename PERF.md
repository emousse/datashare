# PERF — Suivi de performance

## 1. Test de charge des endpoints critiques (k6)

**Endpoints testés :** envoi (`POST /api/files`), métadonnées (`GET /api/download/:token`) et
téléchargement (`POST /api/download/:token`). Script : [`perf/upload-download.js`](perf/upload-download.js).

**Conditions :** MacBook (Apple Silicon), API compilée en mode production (`node dist/main`),
PostgreSQL 17 dans Docker, k6 0.57 dans Docker. Chaque utilisateur virtuel enchaîne en boucle :
envoi → consultation du lien → téléchargement, avec vérification du contenu reçu.

```bash
cd backend && npm run start:perf      # API : base de test, logs JSON, limite de téléchargement relevée
docker run --rm -i -v "$PWD/perf:/perf" grafana/k6:0.57.0 run \
  -e BASE_URL=http://host.docker.internal:3000/api /perf/upload-download.js
# Gros fichiers : ajouter -e FILE_SIZE_MB=100 -e VUS=2 -e DURATION=20s
```

### Objectifs fixés (seuils k6)
| Indicateur | Objectif |
|---|---|
| Erreurs HTTP | < 1 % |
| Envoi 1 Mo — p95 | < 1 s |
| Téléchargement 1 Mo — p95 | < 500 ms |
| Métadonnées — p95 | < 200 ms |

### Résultats

**Test 1 — 10 utilisateurs simultanés, fichiers de 1 Mo, 30 s**

| Mesure (côté client, k6) | Envoi | Métadonnées | Téléchargement |
|---|---|---|---|
| Médiane | 15,1 ms | 2,2 ms | 8,6 ms |
| p95 | **22,8 ms** | **5,8 ms** | **14,7 ms** |
| Max | 222 ms | 37 ms | 1,82 s |

9 555 parcours complets (28 667 requêtes, ~940 requêtes/s), **0 % d'erreur**, tous les seuils respectés.

**Test 2 — 2 utilisateurs, fichiers de 100 Mo, 20 s**

| Mesure | Envoi | Téléchargement |
|---|---|---|
| Médiane | 164 ms | 186 ms |
| p95 | 254 ms | 244 ms |

90 parcours, 9,4 Go transférés dans chaque sens, **0 % d'erreur**.
**Mémoire de l'API : 323 Mo avant, 324 Mo au pic pendant le test** → les fichiers sont bien traités
en flux (écriture Multer `diskStorage`, lecture `StreamableFile`), jamais chargés en mémoire.

### Analyse
- Les temps restent très en dessous des objectifs : le coût est dominé par l'écriture et la lecture
  disque, proportionnel à la taille (≈ 1,6 ms par Mo).
- **Le maximum de 1,82 s au téléchargement ne vient pas de l'API** : pour ces mêmes téléchargements
  de 1 Mo, les logs de l'API donnent une médiane de 6,5 ms, un p95 de 11,4 ms et un maximum de
  **39 ms**. L'écart vient du trajet réseau Docker ↔ macOS du client k6.
- Connexion et inscription prennent ~280 ms : c'est **voulu** (bcrypt coût 12, protection contre la force brute).
- **Limite de débit :** en conditions réelles, 20 téléchargements/min/IP s'appliquent ; elle est
  relevée pour ce test (`DOWNLOAD_THROTTLE_LIMIT`), sinon k6 ne mesurerait que des 429.
- **Limite connue côté navigateur :** le front reçoit le fichier dans un `Blob` (en mémoire) avant
  de l'enregistrer ; c'est lourd pour un fichier proche de 1 Go. Évolution : formulaire HTML natif
  (le navigateur écrit directement sur disque) ou lien de téléchargement signé à courte durée en GET.
- Un premier essai a produit **38 277 erreurs 500** : le dossier d'envoi avait été supprimé pendant
  que l'API tournait. Les logs structurés ont montré la cause (`ENOENT`) immédiatement
  (voir MAINTENANCE.md, procédure de correction).

## 2. Logs structurés et métriques clés

L'API écrit **une ligne JSON par événement** (logger JSON intégré à NestJS 11, `LOG_FORMAT=json` par
défaut) et **une entrée par requête HTTP** (middleware `src/common/request-logger.ts`) :

```json
{"level":"log","pid":58427,"timestamp":1796132644339,"context":"HTTP",
 "message":{"message":"HTTP request","method":"POST","route":"/api/download/:token",
            "statusCode":200,"durationMs":7.59,"requestBytes":0,"responseBytes":1048576}}
```

| Champ | Métrique suivie |
|---|---|
| `route` | Modèle de route : regroupe les mesures et **masque le jeton** de téléchargement |
| `statusCode` + `level` | Taux d'erreurs (warn = 4xx, error = 5xx) |
| `durationMs` | Temps de réponse (médiane, p95, max) |
| `requestBytes` / `responseBytes` | Taille des fichiers envoyés / téléchargés |
| `userId` | Activité par utilisateur (jamais d'email ni de mot de passe) |

La purge quotidienne journalise aussi `{ purged, durationMs }`.

**Analyse des logs du test** (`node perf/analyze-logs.mjs < api.log`) :

| Route | Requêtes | Erreurs | Médiane | p95 | Max | Volume |
|---|---|---|---|---|---|---|
| `POST /api/files` | 9 645 | 0 | 12,9 ms | 20,8 ms | 321 ms | 18,6 Go reçus |
| `GET /api/download/:token` | 9 645 | 0 | 1,3 ms | 3,6 ms | 31 ms | — |
| `POST /api/download/:token` | 9 645 | 0 | 6,5 ms | 11,8 ms | 271 ms | 18,6 Go envoyés |
| `POST /api/auth/login` | 2 | 0 | 269 ms | 275 ms | 275 ms | — |

(Cumul des deux tests ; temps mesurés **dans** l'API, sans le réseau.)

## 3. Budget de performance côté front

Mesuré sur la version de production (`npm run build`, servie par `vite preview`), premier chargement :

| Ressource | Budget | Mesuré (compressé) |
|---|---|---|
| JavaScript | ≤ 120 Ko | **90 Ko** (282 Ko décompressé) |
| CSS | ≤ 15 Ko | **3,4 Ko** |
| Polices | ≤ 80 Ko | **59 Ko** (2 fichiers chargés sur 16 grâce au découpage par alphabet) |
| **Total** | ≤ 250 Ko | **152 Ko**, 4 requêtes |
| Premier affichage (LCP) | ≤ 2,5 s (Core Web Vitals) | **256 ms** en local |

Mesures obtenues avec l'API Performance du navigateur (`performance.getEntriesByType('resource')`,
`largest-contentful-paint`). Les polices sont auto-hébergées (aucune requête vers un service tiers).
Piste si le JavaScript grossit : découper par page (`React.lazy`) pour ne charger « Mon espace »
qu'après connexion.
