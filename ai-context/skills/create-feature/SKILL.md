---
name: create-feature
description: Créer une feature Vue 3 autonome selon l'architecture par feature.
---

# Create Feature

## Quand utiliser

Utiliser cette skill pour créer ou restructurer un domaine métier du frontend Merime.

## Procédure

1. Lire `project/architecture.md` et `rules/frontend/feature-architecture.md`.
2. Identifier les modules métier nécessaires.
3. Créer la structure publique de la feature.
4. Créer uniquement les fichiers nécessaires au premier incrément.
5. Ajouter un barrel `index.ts`.
6. Déclarer les routes propres à la feature.
7. Ajouter les traductions locales.
8. Ajouter les tests ciblés.
9. Vérifier que aucune autre feature n'importe les fichiers internes.

## Structure minimale

```text
src/features/<feature>/
├── components/
├── composables/
├── pages/
├── routes/
├── services/
├── stores/
├── types/
├── validation/
├── index.ts
└── <feature>.spec.ts
```

## Vérification

- Aucun import profond entre features.
- Tous les exports sont accessibles via `index.ts`.
- Les routes sont lazy-loaded.
- Les textes visibles sont traduits.
- Les tests ciblent au moins les comportements principaux.
