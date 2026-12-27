# Composable Rules

## Définition

Un composable encapsule une logique Vue réutilisable liée à un seul domaine:

- données locales réactives;
- cycle de vie;
- logique partagée;
- intégration d'une API;
- gestion d'un formulaire complexe;
- accès PWA;
- logique SEO.

## Règles

- Toujours préfixer le nom par `use`, par exemple `useMedicineSearch`.
- Toujours retourner un objet contenant les propriétés typées.
- Une responsabilité par composable.
- Nettoyer les abonnements, timers, observer et écouteurs.
- Ne pas dupliquer le cache serveur dans un composable.
- Ne pas accéder directement au stockage local pour des données sensibles.
- Ne pas lire les paramètres de route sans utiliser Vue Router.

## Exemple

```ts
export function useMedicineSearch() {
  const query = ref('')
  const filters = reactive({ inStock: true })

  return {
    query,
    filters,
  }
}
```
