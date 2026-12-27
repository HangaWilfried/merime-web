# State Management

## Types d'état

- **Données serveur**: TanStack Query Vue.
- **État global métier**: Pinia seulement si partagé.
- **État local**: `ref`, `reactive` ou `computed`.
- **État URL**: Vue Router pour les filtres, recherche, pagination et onglets.
- **État formulaire**: local à la page ou au composable du formulaire.

## Pinia

- Créer un store par feature.
- Ne pas dupliquer les données déjà présentes dans TanStack Query.
- Ne pas stocker les JWT dans `localStorage` ou `sessionStorage`.
- Préférer les stores typés avec `defineStore`.
- Réinitialiser les stores privés lors de la déconnexion.

## Query Keys

- Centraliser les clés sous `shared/lib/queryKeys.ts` ou dans la feature propriétaire.
- Inclure tous les paramètres qui affectent le résultat.
- Toujours utiliser les fonctions d'invalidation prévues.

Exemple:

```ts
const inventoryKeys = {
  all: ['inventory'] as const,
  list: (pharmacyId: string, filters: InventoryFilters) =>
    ['inventory', pharmacyId, filters] as const,
}
```
