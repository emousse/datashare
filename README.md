# DataShare

Prototype (MVP) d'une plateforme de transfert de fichiers par lien temporaire,
destinée aux freelances et aux petites entreprises.

> README provisoire : il sera complété (fonctionnalités, tests, déploiement) au fil du projet.

## Stack

| Partie | Technologie |
|---|---|
| Front-end | React 19 + Vite + TypeScript, React Router |
| Back-end | NestJS 11 (Node.js 24) + TypeScript |
| Base de données | PostgreSQL 17 (TypeORM) |
| Stockage des fichiers | Système de fichiers local (`UPLOAD_DIR`, par défaut `backend/uploads/`) |

## Structure

```
backend/    API REST NestJS
frontend/   application React
docs/       architecture, modèle de données, contrat OpenAPI
```

## Prérequis

- Node.js 24 (`nvm use` lit le fichier `.nvmrc`)
- Docker et Docker Compose

## Lancer en développement

```bash
cp .env.example .env          # puis adapter les valeurs (JWT_SECRET, DB_PASSWORD…)
docker compose up -d db       # base PostgreSQL

cd backend && npm install
npm run migration:run         # crée / met à jour les tables
npm run start:dev             # API sur http://localhost:3000/api

cd frontend && npm install && npm run dev         # front sur http://localhost:5173
```

## Tests et qualité

```bash
cd backend && npm test               # tests unitaires
cd backend && npm run test:e2e       # tests d'intégration (API + base de test)
cd backend && npm run test:cov:all   # les deux, avec couverture (seuil 70 %)
cd frontend && npm test              # tests unitaires et de composants (Vitest)
cd frontend && npm run e2e           # tests end-to-end Cypress (voir TESTING.md)
```

Les tests d'intégration et E2E utilisent une base séparée, `datashare_test` (créée
automatiquement sur le même serveur PostgreSQL), et un dossier d'envoi à part : ils ne
touchent jamais aux données de développement.

Suivi de qualité et de maintenance :
- [TESTING.md](TESTING.md) — plan de tests, résultats, couverture
- [SECURITY.md](SECURITY.md) — scan de sécurité et décisions
- [PERF.md](PERF.md) — test de charge k6, logs structurés, budget front
- [MAINTENANCE.md](MAINTENANCE.md) — mises à jour, migrations, sauvegardes, correction de bugs

## Base de données

Le schéma est géré par des migrations TypeORM (`backend/src/database/migrations/`) :

```bash
npm run migration:generate -- src/database/migrations/NomDeLaMigration  # depuis les entités
npm run migration:run      # applique les migrations en attente
npm run migration:revert   # annule la dernière migration
```

Après une génération, ajouter la nouvelle classe dans `migrations/index.ts`.

- Documentation interactive de l'API : http://localhost:3000/api/docs
- État de l'API : http://localhost:3000/api/health

## Documentation

- [Architecture](docs/architecture.md)
- [Modèle de données](docs/modele-de-donnees.md)
- [Contrat d'interface OpenAPI](docs/openapi.yaml)
