# SECURITY — Scan de sécurité et décisions

## 1. Scan réalisé

- **Outil :** `npm audit` (base de vulnérabilités GitHub Advisory), sur le back-end et le front-end.
- **Date :** 1er décembre 2026.
- **Périmètre :** dépendances de **production** (livrées avec l'application) et de **développement**
  (outils de test et de build, jamais exécutés en production).

```bash
cd backend  && npm audit --omit=dev   # production
cd backend  && npm audit              # production + développement
cd frontend && npm audit --omit=dev
cd frontend && npm audit
```

## 2. Résultats et décisions

### Corrigé

| Paquet | Gravité | Problème | Action |
|---|---|---|---|
| `cross-spawn` 7.0.6 (via TypeORM → glob) | Critique | Injection de commande **sous Windows** en lançant des fichiers `.bat` | `npm audit fix` (sans `--force`) → **7.1.2**. Tous les tests rejoués. |
| `extract-zip`, `qs`, `uuid` (via Cypress 14) | Élevée / modérée | Traversée de chemins à l'extraction, déni de service | Cypress installé directement en **16.4.0** (version corrigée). ⚠️ Version publiée le 25/11/2026, récente : à surveiller. |

### Accepté (production) — risque analysé

| Paquet | Gravité | Problème | Pourquoi c'est accepté |
|---|---|---|---|
| `glob` 10.x, `minimatch` (via **TypeORM 0.3**) | Modérée | Traversée de fichiers après annulation (`AbortSignal`) ; déni de service par motif complexe | Ces fonctions servent à charger les entités/migrations **par motif de chemin** (`*.entity.ts`). DataShare liste ses entités et migrations **explicitement** (`database.config.ts`, `migrations/index.ts`) : le code vulnérable n'est pas appelé, et aucun motif ne vient d'un utilisateur. Le seul correctif est **TypeORM 1.x** (version majeure, changements incompatibles) : migration planifiée (voir MAINTENANCE.md). |

### Accepté (développement uniquement)

| Paquet | Gravité | Problème | Pourquoi c'est accepté |
|---|---|---|---|
| `vitest` 3, `@vitest/mocker`, `tinypool` | Critique / modérée | Lecture de fichiers via le serveur de mocks ; pollution de prototype menant à l'exécution de code | Vitest est lancé en mode `vitest run` sur le poste du développeur, **sans** serveur exposé ni options de workers contrôlées par un tiers. Rien n'est livré en production (`npm audit --omit=dev` : 0). Correctif = Vitest 5 (majeure) : mise à jour planifiée. |
| `@nestjs/cli`, `jest` (via `glob`, `minimatch`) | Modérée | Mêmes failles que ci-dessus | Outils de build et de test, motifs écrits par l'équipe, rien d'exposé. |

### Ignoré
Aucune alerte n'a été ignorée sans analyse.

## 3. Bilan

| | Production (`--omit=dev`) | Total (production + développement) |
|---|---|---|
| Back-end | 3 modérées (TypeORM, code non utilisé) | 12 modérées |
| Front-end | **0** | 7 (5 modérées, 2 critiques : Vitest) |

**Règle appliquée :** ne jamais lancer `npm audit fix --force` à l'aveugle (il impose des versions
majeures, ici même une **rétrogradation** de TypeORM) ; lire chaque alerte, évaluer si le code
vulnérable est réellement atteignable, corriger ce qui peut l'être sans rupture, documenter le reste.

## 4. Mesures de sécurité de l'application (rappel)

| Domaine | Mesure |
|---|---|
| Mots de passe | bcrypt (coût 12), jamais stockés ni renvoyés en clair |
| Authentification | JWT signé (HS256), durée 1 h, secret dans `.env` |
| Force brute | 5 inscriptions/connexions et 20 téléchargements par minute et par IP (429) |
| Liens | Jeton aléatoire de 32 octets (non devinable), distinct de l'identifiant |
| Accès aux fichiers | Historique et suppression filtrés par propriétaire **en SQL** ; fichier d'un autre → 404 |
| Fichiers envoyés | 1 Go max, exécutables refusés, nom sur disque = UUID (pas de *path traversal*) |
| Téléchargement | Toujours en pièce jointe + `X-Content-Type-Options: nosniff` |
| Entrées | Validation de tous les champs (`ValidationPipe`, champs inconnus refusés) |
| Journaux | Jeton de téléchargement masqué (`/api/download/:token`), mots de passe jamais journalisés |
| Base de données | Port exposé uniquement en local ; contraintes `UNIQUE` et `CHECK` |

**Limites connues :** JWT dans le `localStorage` (exposé en cas de XSS, atténué par l'échappement
automatique de React et la durée de 1 h) ; pas de HTTPS en local (à fournir par un reverse proxy
en production) ; pas d'antivirus sur les fichiers envoyés.
