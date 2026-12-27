---
name: merime-frontend
description: Appliquer l'architecture, les règles UI, SEO, PWA, imports et tests du frontend Merime.
---

# Merime Frontend

## Quand utiliser

Utiliser cette skill pour toute modification du frontend Merime.

## Règles centrales

- Architecture par feature.
- Vue 3, TypeScript, Vite, Tailwind CSS.
- Pinia pour l'état global nécessaire.
- TanStack Query Vue pour les données serveur.
- Zod pour les formulaires.
- Vue I18n pour tous les textes visibles.
- Mobile-first à 390 px.
- Pages publiques indexables seulement avec métadonnées SEO complètes.
- PWA avec aucune donnée privée mise en cache.
- Imports CSV/Excel traités avec aperçu, validation, rapport et exécution asynchrone.

## Avant toute implémentation

Lire:

- `ai-context/project/architecture.md`
- `ai-context/rules/frontend/feature-architecture.md`
- `ai-context/rules/frontend/coding-conventions.md`
- `ai-context/rules/frontend/ui-design.md`
- `ai-context/rules/frontend/seo.md`
- `ai-context/rules/frontend/pwa.md`

## Feature Import

Une feature d'import doit couvrir:

- choix catalogue, stock ou les deux;
- modèle CSV/XLSX téléchargeable;
- sélection de fichier;
- analyse asynchrone;
- aperçu des nouvelles lignes, mises à jour et erreurs;
- import des lignes valides;
- rapport des lignes ignorées;
- bilan final;
- annulation avant exécution.
