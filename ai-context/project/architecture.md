# Architecture Frontend

## Structure générale

```text
src/
├── app/
│   ├── router/
│   ├── providers/
│   └── app.config.ts
├── features/
│   ├── search/
│   ├── pharmacy/
│   ├── reservation/
│   ├── payment/
│   ├── inventory/
│   ├── import/
│   ├── auth/
│   ├── notifications/
│   └── admin/
├── shared/
│   ├── components/
│   ├── composables/
│   ├── lib/
│   ├── services/
│   ├── types/
│   └── validation/
├── layouts/
├── pages/
├── locales/
├── assets/
└── main.ts
```

## Architecture par feature

Chaque feature doit être autonome:

```text
src/features/inventory/
├── components/
├── composables/
├── pages/
├── routes/
├── services/
├── stores/
├── types/
├── validation/
├── locales/
├── index.ts
└── inventory.spec.ts
```

Une feature ne doit pas importer directement les fichiers internes d'une autre feature. Elle utilise uniquement son barrel `index.ts`.

## Responsabilités

- `pages/`: composition de page, SEO et route guard.
- `components/`: composants propres à la feature.
- `composables/`: logique Vue réutilisable.
- `services/`: appels API et mapping des réponses.
- `stores/`: état UI global propre à la feature.
- `types/`: contrats TypeScript internes.
- `validation/`: schémas Zod.
- `routes/`: déclarations Vue Router propres à la feature.
- `shared/`: uniquement les composants et utilitaires réellement partagés.

## Flux des données

1. Une page appelle un composable ou un service.
2. TanStack Query Vue gère les données serveur.
3. Pinia gère uniquement les états globaux nécessaires.
4. Zod valide les données externes et les formulaires.
5. Le composant présente les états chargement, erreur, vide et succès.
6. Les mutations invalident les requêtes concernées.

## Interdictions

- Pas de couches React, hooks React ou conventions React.
- Pas de logique API dans les composants d'affichage.
- Pas de requêtes API dans un composant de présentation.
- Pas de store global pour l'état local d'un formulaire.
- Pas de duplication des données serveur dans Pinia.

## Contrat API

- Le contrat OpenAPI publié par le backend est la source de vérité des échanges.
- Synchroniser le document depuis `/api/v1/openapi.json`, puis générer le client typé avec Hey API.
- Utiliser les opérations et types générés; ne pas maintenir de copie manuelle des DTO backend.
- Configurer le client fetch avec `credentials: include` pour les sessions par cookie.
