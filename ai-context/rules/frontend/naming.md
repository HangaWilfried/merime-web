# Naming Conventions

## Fichiers

- Composants: `PascalCase.vue`, par exemple `MedicineCard.vue`.
- Pages: `PascalCase.vue`, par exemple `SearchPage.vue`.
- Composables: `useCamelCase.ts`, par exemple `useInventoryImport.ts`.
- Services: `camelCase.ts`, par exemple `inventoryService.ts`.
- Stores: `camelCaseStore.ts`, par exemple `reservationStore.ts`.
- Types: `camelCase.ts` ou `types.ts`.
- Tests: `<subject>.spec.ts` ou `<subject>.test.ts`.
- Routes: `routes.ts`.

## Identifiants

- Variables et fonctions: `camelCase`.
- Classes: `PascalCase`.
- Types et interfaces: `PascalCase`.
- Constantes immuables: `UPPER_SNAKE_CASE`.
- Clés Pinia: nom métier stable.
- Clés Query: centralisées sous `queryKeys`.
- Clés i18n: nombres pointés par feature, par exemple `inventory.import.preview`.
- Routes: noms explicites en kebab-case dans Vue Router.
