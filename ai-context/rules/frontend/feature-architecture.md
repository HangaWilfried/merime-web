# Feature Architecture

## Principe

Le frontend doit suivre une architecture par feature. Le nom du dossier décrit le domaine métier, pas le type technique.

Exemples valides:

```text
features/search
features/reservation
features/inventory
features/import
features/admin/medicines
features/admin/pharmacies
```

Exemples à éviter:

```text
components/reservation
views/inventory
hooks/admin
services/all-products
```

## Règles

- Une feature possède ses pages, composants, composables, routes, services, stores et types.
- Une feature doit être importée par son barrel `index.ts`.
- Une feature ne doit pas connaître l'arborescence interne d'une autre feature.
- Les composants partagés uniquement par deux features peuvent être migrés vers `shared/` après validation.
- Les composants qui ne sont jamais réutilisés restent dans la feature.
- Un module trop volumineux doit être découpé par sous-domaine, comme `admin/medicines` et `admin/pharmacies`.
- La suppression ou le renommage d'une feature doit passer par une recherche globale des imports.

## Créer une feature

1. Identifier le domaine métier.
2. Créer le dossier sous `src/features/<feature>/`.
3. Créer un `index.ts` public.
4. Ajouter les sous-dossiers nécessaires.
5. Déclarer ses routes dans `routes/`.
6. Ajouter les traductions propres à la feature.
7. Ajouter au moins un test ciblé.
