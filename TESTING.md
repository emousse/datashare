# TESTING — Plan de tests de DataShare

## 1. Plan de tests (fonctionnalités critiques)

| # | Fonctionnalité | Risque principal | Unitaire | Intégration (API + base) | E2E navigateur | Critères d'acceptation |
|---|---|---|---|---|---|---|
| 1 | Création de compte (US03) | Doublon d'email, mot de passe stocké en clair | `auth.service.spec`, `users.service.spec`, `validation.test` | `auth.e2e-spec` | `1-compte.cy` | 201 ; email normalisé et unique (409) ; mot de passe ≥ 8 caractères (400) ; hash bcrypt en base |
| 2 | Connexion (US04) | Accès sans droits, force brute | `auth.service.spec`, `jwt-auth.guard.spec`, `AuthProvider.test` | `auth.e2e-spec` | `1-compte.cy` | JWT valide 1 h ; même message 401 si email inconnu ou mot de passe faux ; 429 après 5 essais/min ; JWT falsifié ou expiré refusé |
| 3 | Envoi de fichier (US01) | Fichier dangereux ou trop gros, fichier orphelin | `files.service.spec`, `upload.config.spec`, `upload-file.dto.spec`, `HomePage.test`, `files.test` | `files.e2e-spec` | `2-partage.cy` | 201 + lien ; 1 Go max (413) ; exécutables refusés (415) ; 1 à 7 jours ; aucun fichier laissé sur le disque en cas d'échec |
| 4 | Téléchargement via lien (US02) | Accès sans mot de passe, lien deviné | `download.service.spec`, `DownloadPage.test` | `download.e2e-spec` | `2-partage.cy` | Contenu identique à l'octet ; 401 si mot de passe absent/faux ; 404 lien inconnu ; 410 lien expiré ; 429 au-delà de 20 essais/min |
| 5 | Historique (US05) | Voir les fichiers d'un autre | `files-history.spec`, `MySpacePage.test` | `history.e2e-spec` | `3-historique.cy` | Fichiers actifs par défaut ; filtres Tous/Actifs/Expirés ; **uniquement ses propres fichiers** ; aucune donnée sensible renvoyée |
| 6 | Suppression (US06) | Supprimer le fichier d'un autre | `files-delete.spec`, `MySpacePage.test` | `delete.e2e-spec` | `3-historique.cy` | 204 ; ligne et fichier supprimés, lien en 404 ; confirmation obligatoire ; fichier d'un autre → 404 sans modification |
| 7 | Purge des fichiers expirés (US10) | Disque saturé, liens morts affichés | `purge.service.spec` | `purge.e2e-spec` | — | Supprime seulement les expirés (base puis disque), par lots de 500 |
| 8 | Session expirée | Utilisateur bloqué sur une erreur | `sessionExpiry.test` | — | — | Déconnexion propre et retour à la connexion avec explication |

**Trois niveaux de tests :**
- **Unitaires** : une classe ou un composant isolé, dépendances simulées (*mocks*). Back : Jest. Front : Vitest + Testing Library.
- **Intégration** : l'API NestJS complète, interrogée en HTTP (Supertest), sur une **vraie base PostgreSQL** (`datashare_test`) et un vrai disque.
- **End-to-end** : un vrai navigateur (Cypress) pilote le front, qui appelle la vraie API.

## 2. Lancer les tests

Prérequis : Node 24 (`nvm use`), Docker, base lancée (`docker compose up -d db`).

```bash
# Back-end
cd backend
npm test                # unitaires
npm run test:e2e        # intégration (API + base de test)
npm run test:cov:all    # unitaires + intégration, couverture, seuil 70 % vérifié

# Front-end
cd frontend
npm test                # unitaires et composants
npm run test:cov        # avec couverture

# End-to-end (Cypress) — trois terminaux
cd backend && npm run start:e2e   # API isolée : base datashare_test vidée, limites relevées
cd frontend && npm run dev        # front
cd frontend && npm run e2e        # tests Cypress (npm run e2e:open : mode interactif)
```

Les tests d'intégration et E2E utilisent la base **`datashare_test`** (créée automatiquement) et
un dossier d'envoi séparé : ils ne touchent jamais aux données de développement.

## 3. Résultats

| Suite | Outil | Tests | Résultat |
|---|---|---|---|
| Back — unitaires | Jest | 97 (14 suites) | ✅ tous passent |
| Back — intégration | Jest + Supertest + PostgreSQL | 49 (7 suites) | ✅ tous passent |
| Front — unitaires et composants | Vitest + Testing Library | 85 (12 fichiers) | ✅ tous passent |
| End-to-end | Cypress 16 | 4 tests (3 scénarios) | ✅ tous passent |

**Scénarios E2E :**
1. `1-compte.cy` — créer un compte, se déconnecter, échouer puis réussir la reconnexion.
2. `2-partage.cy` — envoyer un fichier protégé (3 jours), l'ouvrir sans compte, échouer avec un mauvais mot de passe puis **télécharger le contenu exact** ; refus d'un `.exe` avant envoi.
3. `3-historique.cy` — retrouver le fichier dans « Mes fichiers », le supprimer après confirmation, vérifier que le lien ne fonctionne plus.

## 4. Couverture de code (seuil : 70 %)

| Application | Instructions | Branches | Fonctions | Lignes |
|---|---|---|---|---|
| Back-end (unitaires + intégration) | **98,95 %** | **81,14 %** | **100 %** | **98,82 %** |
| Front-end | **95,87 %** | **90,87 %** | **89,24 %** | **95,87 %** |

Le seuil de 70 % est **vérifié automatiquement** côté back (`coverageThreshold` dans
`backend/jest.coverage.json`) : `npm run test:cov:all` échoue en dessous.
Exclus de la mesure : `main.ts` (démarrage), `data-source.ts` (CLI) et les migrations.

**Back-end**

![Rapport de couverture du back-end](docs/images/coverage-backend.jpg)

**Front-end**

![Rapport de couverture du front-end](docs/images/coverage-frontend.jpg)

Les rapports HTML complets sont générés dans `backend/coverage/` et `frontend/coverage/`
(non versionnés).

## 5. Ce que les tests ont permis de trouver

| Défaut | Détecté par |
|---|---|
| Déconnexion depuis « Mon espace » laissant l'utilisateur connecté | Test de composant existant (étape 3) |
| Déconnexion renvoyant sur `/login` au lieu de l'accueil | Test manuel → test de non-régression ajouté |
| Champ vide du formulaire d'envoi donnant une durée indéfinie | Test unitaire du DTO |
| Couverture du back sous-estimée (tests d'intégration non comptés) | Lecture du rapport fichier par fichier |
| Course entre deux redirections à l'expiration de session | Test `sessionExpiry.test` |
