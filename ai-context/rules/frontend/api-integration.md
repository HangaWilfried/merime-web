# API Integration

## Structure

Chaque feature possède son propre dossier `services/`:

```text
features/inventory/services/inventoryApi.ts
features/import/services/importApi.ts
```

Les clients HTTP partagés doivent rester dans `shared/services/`.

## Règles

- Utiliser un client HTTP central pour les interceptions, headers, erreurs et tokens.
- Valider les réponses externes avec Zod lorsque les types ne proviennent pas d'une génération de contrat.
- Ne pas appeler directement `fetch` depuis les composants.
- Mapper les erreurs API vers des clés i18n.
- Ajouter `AbortController` lorsque les requêtes peuvent devenir obsolètes.
- Gérer les erreurs 401, 403, 404, 422 et les erreurs réseau au bon niveau.
- L'état serveur doit être géré par TanStack Query Vue.

## Contrat OpenAPI

Si des fichiers OpenAPI sont utilisés:

- Les spécifications sont la source de vérité.
- Les clients générés ne doivent pas être modifiés à la main.
- Les fonctions ou hooks générés doivent être adaptés dans une couche service de feature.
- Les modifications du contrat doivent être accompagnées d'une régénération.
