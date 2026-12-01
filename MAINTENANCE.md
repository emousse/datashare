# MAINTENANCE — Procédures de maintenance et de correction

## 1. Mise à jour des dépendances

| Type de mise à jour | Fréquence | Risque | Procédure |
|---|---|---|---|
| **Correctifs de sécurité** (`npm audit`) | Dès l'alerte, contrôle **hebdomadaire** | Faible (versions mineures) | `npm audit` → `npm audit fix` **sans `--force`** → tests complets → analyse écrite dans SECURITY.md pour ce qui reste |
| **Mineures / correctives** (`x.Y.z`) | **Mensuelle** | Faible à moyen | `npm outdated` → `npm update` → tests complets → lecture des notes de version |
| **Majeures** (`X.y.z`) | **Trimestrielle**, une à la fois, sur une branche dédiée | **Élevé** (changements incompatibles) | Lire le guide de migration → mettre à jour une seule dépendance → corriger → tests complets + E2E → PR relue |
| **Node.js** | À chaque nouvelle version **LTS** (octobre) | Moyen | Modifier `.nvmrc` → réinstaller (`rm -rf node_modules && npm ci`) → tests complets |
| **PostgreSQL** (image Docker) | Version mineure : mensuelle ; majeure : annuelle | Majeure : élevé (format des données) | Sauvegarde (§ 3) → changer l'image dans `docker-compose.yml` → `pg_upgrade` ou export/import |

**« Tests complets »** = `npm run lint`, `npm run build`, `npm run test:cov:all` (back), `npm run test:cov`
(front), puis `npm run e2e`.

**Mises à jour majeures en attente :**
| Dépendance | Version | Cible | Raison |
|---|---|---|---|
| TypeORM | 0.3.31 | 1.x | Corrige les alertes `glob`/`minimatch` (SECURITY.md) ; API modifiée |
| Vitest | 3.2 | 5.x | Corrige les alertes critiques de développement |
| `@nestjs/cli` | 11 | 12 | Alertes `glob` de développement |

**Risques à surveiller :** une version **très récente** peut être instable ou compromise (attaque
de la chaîne d'approvisionnement) : préférer une version publiée depuis au moins quelques jours et
toujours relire le diff du `package-lock.json`.

## 2. Évolution du schéma de base de données

Le schéma n'est **jamais** modifié automatiquement (`synchronize: false`) : uniquement par migrations.

```bash
cd backend
npm run migration:generate -- src/database/migrations/NomDeLaMigration  # depuis les entités
# 1. relire le SQL généré (types, contraintes, valeurs par défaut)
# 2. ajouter la classe dans src/database/migrations/index.ts
npm run migration:run       # appliquer
npm run migration:revert    # annuler la dernière si besoin
```

Toujours **sauvegarder** la base avant une migration en production, et tester `revert` puis `run`
en local.

## 3. Sauvegardes et restauration

| Donnée | Où | Sauvegarde |
|---|---|---|
| Base PostgreSQL | Volume Docker `db-data` | `docker exec datashare-db pg_dump -U datashare datashare > sauvegarde.sql` (quotidienne) |
| Fichiers envoyés | Dossier `UPLOAD_DIR` | Copie du dossier, **au même moment** que la base (sinon liens cassés) |

Restauration : `docker exec -i datashare-db psql -U datashare datashare < sauvegarde.sql`, puis
remettre le dossier de fichiers correspondant.

## 4. Tâches automatiques

| Tâche | Quand | Effet | Suivi |
|---|---|---|---|
| Purge des fichiers expirés (US10) | Chaque nuit à 3 h (heure de Paris) | Supprime les fichiers expirés (base puis disque), par lots de 500 | Log `Purge des fichiers expirés terminée` avec `purged` et `durationMs` ; erreurs disque journalisées une à une |

## 5. Procédure de correction d'un bug

1. **Reproduire** : noter les étapes, le compte, l'heure ; retrouver la requête dans les logs JSON
   (`route`, `statusCode`, `userId`, `timestamp`).
2. **Écrire un test qui échoue** (unitaire, intégration ou E2E selon l'endroit du bug).
3. **Corriger** sur une branche `fix/description-courte`, jusqu'à ce que le test passe.
4. **Tests complets** (§ 1), puis PR relue avec un commit `fix: …`.
5. **Après livraison** : surveiller les logs de la route concernée (erreurs, durées).

### Exemple réel : 500 sur tous les envois

| Étape | Constat |
|---|---|
| Symptôme | Pendant un test de charge, 100 % des `POST /api/files` en **500** |
| Logs | `{"level":"error", … "Error: ENOENT: no such file or directory, open '…/uploads/perf/…'"}` |
| Cause | Le dossier `UPLOAD_DIR` avait été supprimé **pendant** que l'API tournait ; il n'est créé qu'au démarrage |
| Correction | Redémarrer l'API (le dossier est recréé) ; consigne : ne jamais supprimer ce dossier à chaud |
| Durée du diagnostic | Quelques secondes, grâce aux logs structurés |

## 6. Problèmes fréquents

| Symptôme | Cause probable | Solution |
|---|---|---|
| L'API ne démarre pas : `Variable d'environnement manquante` | `.env` incomplet | Comparer avec `.env.example` |
| `GET /api/health` → `database: down` | PostgreSQL arrêté | `docker compose up -d db` |
| Erreur `relation "files" does not exist` | Migrations non appliquées | `npm run migration:run` |
| Envois en 500 (`ENOENT`) | Dossier `UPLOAD_DIR` supprimé ou non accessible | Vérifier le dossier et ses droits, redémarrer l'API |
| Beaucoup de 429 | Limite de débit atteinte | Normal contre la force brute ; ajuster `AUTH_THROTTLE_LIMIT` / `DOWNLOAD_THROTTLE_LIMIT` si besoin |
| Utilisateur renvoyé vers la connexion | JWT expiré (1 h) | Normal : se reconnecter |
