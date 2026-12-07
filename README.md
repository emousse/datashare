# DataShare

Prototype (MVP) d'une plateforme de transfert de fichiers par lien temporaire, destinée aux
freelances et aux petites entreprises : on dépose un fichier, on obtient un lien à partager,
le destinataire le télécharge sans créer de compte.

## Fonctionnalités

| US | Fonctionnalité | Où |
|---|---|---|
| US03 | Créer un compte (email unique, mot de passe ≥ 8 caractères) | `/register` |
| US04 | Se connecter (JWT d'une heure), se déconnecter | `/login` |
| US01 | Téléverser un fichier (1 Go max, exécutables refusés), choisir sa durée (1 à 7 jours) et un mot de passe facultatif, copier le lien | `/` |
| US02 | Télécharger via le lien, sans compte, avec le mot de passe s'il y en a un | `/download/:token` |
| US05 | Consulter l'historique de ses fichiers, filtrer Tous / Actifs / Expirés | `/mon-espace` |
| US06 | Supprimer un de ses fichiers (le lien cesse aussitôt de fonctionner) | `/mon-espace` |
| US10 | Purge automatique des fichiers expirés, chaque nuit à 3 h | tâche planifiée de l'API |

Les fonctionnalités optionnelles US07 (envoi anonyme), US08 (tags) et US09 (téléversement
multiple) ne sont pas réalisées ; le modèle de données prévoit déjà l'envoi anonyme.

## Stack

| Partie | Technologie |
|---|---|
| Front-end | React 19 + Vite + TypeScript, React Router 7, CSS Modules |
| Back-end | NestJS 11 (Node.js 24) + TypeScript |
| Base de données | PostgreSQL 17 (TypeORM, migrations explicites), lancée avec Docker Compose |
| Stockage des fichiers | Disque local (`UPLOAD_DIR`, par défaut `backend/uploads/`) |
| Tests | Jest + Supertest (back), Vitest + Testing Library (front), Cypress (E2E), k6 (charge) |

## Structure

```
backend/    API REST NestJS (src/auth, users, files, storage, health, database)
frontend/   application React (src/pages, components, api, auth)
docs/       architecture, modèle de données, contrat OpenAPI, captures
perf/       script de test de charge k6 et analyse des logs
```

## Prérequis

- **Node.js 24** (`nvm use` lit le fichier `.nvmrc`)
- **Docker** et Docker Compose (pour PostgreSQL)
- Ports libres : 5432 (base), 3000 (API), 5173 (front)

## Installation et lancement

```bash
# 1. Configuration
cp .env.example .env        # puis remplacer DB_PASSWORD et JWT_SECRET (openssl rand -hex 32)

# 2. Base de données : crée le conteneur, l'utilisateur et la base décrits dans .env
docker compose up -d db

# 3. API
cd backend
npm install
npm run migration:run       # crée les tables, contraintes et index
npm run start:dev           # http://localhost:3000/api

# 4. Front-end (dans un autre terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

Ouvrir http://localhost:5173, créer un compte, puis envoyer un fichier.

- Documentation interactive de l'API (Swagger) : http://localhost:3000/api/docs
- État de l'API et de la base : http://localhost:3000/api/health

### Variables d'environnement (`.env`)

| Variable | Rôle | Valeur d'exemple |
|---|---|---|
| `PORT` | Port de l'API | `3000` |
| `FRONTEND_URL` | Origine autorisée par CORS | `http://localhost:5173` |
| `DB_HOST`, `DB_PORT` | Adresse de PostgreSQL | `localhost`, `5432` |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Compte et base (utilisés aussi par Docker Compose) | `datashare`, —, `datashare` |
| `JWT_SECRET` | Secret de signature des JWT (**obligatoire**, long et aléatoire) | — |
| `JWT_EXPIRES_IN` | Durée de validité d'un JWT, en secondes | `3600` |
| `AUTH_THROTTLE_LIMIT` | Inscriptions / connexions par minute et par IP | `5` |
| `DOWNLOAD_THROTTLE_LIMIT` | Tentatives de téléchargement par minute et par IP | `20` |
| `UPLOAD_DIR` | Dossier des fichiers envoyés (relatif à `backend/`) | `uploads` |
| `LOG_FORMAT` | `json` (logs structurés) ou `pretty` (lisible) | `json` |

Le fichier `.env` n'est jamais versionné.

### Version de production

```bash
cd backend && npm run build && npm run migration:run:prod && npm run start:prod
cd frontend && npm run build      # fichiers statiques dans frontend/dist/, à servir derrière HTTPS
```

## Base de données (scripts de déploiement)

- `docker-compose.yml` : serveur PostgreSQL 17, données dans le volume `db-data`, port exposé
  seulement sur la machine locale.
- `backend/src/database/migrations/` : schéma complet (tables, contraintes `UNIQUE`/`CHECK`,
  clés étrangères, index), appliqué par `npm run migration:run`.

```bash
npm run migration:run       # applique les migrations en attente
npm run migration:revert    # annule la dernière migration
npm run migration:generate -- src/database/migrations/NomDeLaMigration  # depuis les entités
```

Après une génération, relire le SQL puis ajouter la classe dans `migrations/index.ts`
(procédure détaillée dans [MAINTENANCE.md](MAINTENANCE.md)).

## Données de démonstration

```bash
cd backend
npm run demo:seed     # base séparée datashare_demo : un compte et des fichiers dans tous les états
npm run start:demo    # API sur ces données (puis le front : npm run dev)
```

Le compte de démo et ses mots de passe sont dans `backend/scripts/seed-demo.ts` ; la commande
affiche les liens de téléchargement. Les données de développement ne sont pas touchées.

## Tests et qualité

```bash
cd backend
npm test               # tests unitaires
npm run test:e2e       # tests d'intégration (API + base de test)
npm run test:cov:all   # les deux, avec couverture (seuil 70 % vérifié)

cd frontend
npm test               # tests unitaires et de composants (Vitest)
npm run e2e            # tests end-to-end Cypress (API à lancer avec npm run start:e2e, voir TESTING.md)
```

Les tests d'intégration et E2E utilisent une base séparée, `datashare_test`, créée
automatiquement, et un dossier d'envoi à part : ils ne touchent jamais aux données de
développement.

Suivi de qualité et de maintenance :
- [TESTING.md](TESTING.md) — plan de tests, résultats, couverture
- [SECURITY.md](SECURITY.md) — scan de sécurité, décisions, mesures de sécurité
- [PERF.md](PERF.md) — test de charge k6, logs structurés, budget front
- [MAINTENANCE.md](MAINTENANCE.md) — mises à jour, migrations, sauvegardes, correction de bugs

## Documentation

- [Architecture](docs/architecture.md)
- [Modèle de données](docs/modele-de-donnees.md)
- [Contrat d'interface OpenAPI](docs/openapi.yaml) (aussi servi par l'API sur `/api/docs`)
