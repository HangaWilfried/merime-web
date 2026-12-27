---
description: Règles automatiques pour le code frontend Vue 3 de Merime
applyTo: 'src/**/*.{ts,tsx,vue}'
---

# Instructions Frontend Merime

- Utiliser Vue 3 Composition API avec `<script setup lang="ts">`.
- Respecter TypeScript strict et ne jamais utiliser `any`.
- Utiliser l'architecture par feature.
- Utiliser les imports via `@/`.
- Utiliser Tailwind CSS et les composants partagés existants.
- Utiliser Vue I18n pour tout texte visible.
- Utiliser TanStack Query Vue pour les données serveur.
- Utiliser Pinia uniquement pour l'état global partagé.
- Protéger les pages privées avec `noindex`.
- Lazy-loader les pages.
- Ne jamais mettre en cache les données privées ou les secrets dans le service worker.
- Ajouter des tests pour les fonctionnalités nouvelles ou corrigées.
- Utiliser Vitest avec jsdom et Vue Test Utils pour les tests unitaires.
- Utiliser Playwright pour les tests E2E.
- Utiliser WireMock pour toutes les API simulées dans Playwright.
- Conserver les tests unitaires à côté des sources concernées.
- Conserver les mappings WireMock dans `wiremock/mappings/`.
- Ne pas laisser les tests E2E appeler les vrais services externes.
- Préparer les scripts `test:unit`, `test:e2e` et `test:e2e:ci`.
