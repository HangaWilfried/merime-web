# Merime Frontend Overview

## Produit

Merime est une application mobile-first dédiée aux patients, aux officines, aux équipes de pharmacie et aux administrateurs. Elle permet notamment:

- la recherche de médicaments;
- la recherche de pharmacies et des pharmacies de garde;
- les réservations et le retrait avec code;
- les paiements Mobile Money;
- la gestion du catalogue, du stock et des horaires;
- l'import CSV/Excel;
- la vérification des officines;
- la gestion des équipes;
- les notifications;
- l'administration du catalogue central et des pharmacies.

## Technologies

- Vue 3
- TypeScript
- Vite
- Tailwind CSS
- PWA
- Vue Router
- Pinia
- TanStack Query Vue
- Zod
- Vue I18n
- Vitest
- Vue Test Utils
- Playwright

## Contraintes principales

- Le produit doit fonctionner comme PWA installable sur mobile.
- Les écrans critiques doivent rester rapides sur réseaux mobiles instables.
- Les modules patients et les pages publiques doivent être optimisés pour le référencement.
- Les espaces authentifiés peuvent utiliser l'indexation conditionnelle, mais ne doivent pas exposer de données privées.
- Les imports CSV/Excel doivent utiliser des états de chargement progressifs, une prévisualisation et un résultat vérifiable.
