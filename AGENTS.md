# Instructions Frontend Merime

## Portée

Ces instructions s'appliquent au dépôt frontend Merime.

## Documentation obligatoire

Avant toute modification, lire:

- `ai-context/README.md`
- `ai-context/project/architecture.md`
- `ai-context/project/overview.md`
- `ai-context/rules/frontend/feature-architecture.md`
- `ai-context/rules/frontend/coding-conventions.md`
- `ai-context/rules/frontend/ui-design.md`
- `ai-context/rules/frontend/seo.md`
- `ai-context/rules/frontend/pwa.md`
- `ai-context/rules/frontend/testing.md`

## Stack obligatoire

- Vue 3 Composition API
- TypeScript strict
- Vite
- Tailwind CSS
- shadcn-vue (`reka-ui`, `@lucide/vue`, composants dans `src/shared/ui/`)
- PWA
- Pinia
- Vue Router
- Vue I18n
- VeeValidate + Yup (`@vee-validate/yup`) pour la validation des formulaires
- Zod (données externes / API)
- TanStack Query Vue
- Hey API pour générer les clients depuis le contrat OpenAPI du backend
- Vitest
- Vue Test Utils
- Playwright
- WireMock

## Règles absolues

- Architecture par feature exclusivement.
- Aucun `any`.
- Aucun import relatif profond.
- Tous les textes visibles sont traduits.
- Les pages publiques ont canonical, titre, description, Open Graph et données structurées.
- Les pages privées utilisent `noindex`.
- Aucun secret ou donnée sensible dans le stockage local.
- Les API passent par un service de feature.
- Les tests E2E utilisent WireMock.
- Toute nouvelle fonctionnalité contient ses tests ciblés.
- Toujours relire le HTML exact des écrans Stitch dans la session courante avant de coder une UI (jamais de mémoire) et respecter fidèlement le layout, les contrôles, les en-têtes sticky opaques et le masquage de la tab bar mobile quand la maquette le prévoit.
