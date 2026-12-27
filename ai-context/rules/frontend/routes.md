# Route Rules

## Convention

- Déclarer les routes dans la feature propriétaire.
- Ajouter les routes publiques à la composition centrale Vue Router.
- Utiliser des noms de routes explicites.
- Utiliser des paramètres dynamiques pour les ressources.
- Conserver l'état des filtres dans l'URL lorsqu'il est partageable.

Exemple:

```ts
export const searchRoutes = [
  {
    path: '/medicaments',
    name: 'medicines',
    component: () => import('../pages/MedicineSearchPage.vue'),
  },
]
```

## Lazy Loading

- Charger les pages avec `() => import(...)`.
- Ne pas lazy-loader les composants critiques du shell initial inutilement.
- Précharger les routes probables après le chargement initial.

## Guards

- Protéger les pages privées avec des guards centralisés.
- Lire les rôles uniquement depuis le contexte utilisateur vérifié par le backend.
- Ne pas utiliser les claims JWT bruts pour décider des autorisations.
- Ne pas afficher une interface sensible avant confirmation des permissions.

## SEO

- Toute route publique doit avoir une route stable et indexable.
- Ne pas utiliser les hashes pour représenter une page publique.
- Ne pas utiliser des liens `javascript:`.
- Les résultats paginés doivent disposer de liens lisibles et canonisés.
