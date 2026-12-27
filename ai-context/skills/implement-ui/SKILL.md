---
name: implement-ui
description: Implémenter une interface Merime à partir des maquettes sans modifier la charte.
---

# Implement UI

## Avant toute modification

- Lire `rules/frontend/ui-design.md`.
- Consulter les écrans Stitch concernés.
- Vérifier les composants et tokens déjà disponibles.
- Identifier les états visibles dans les maquettes.

## Procédure

1. Construire la page mobile-first.
2. Réutiliser les couleurs et le spacing Merime.
3. Ajouter les bottom sheets et dialogs existants.
4. Ajouter les états chargement, vide, erreur et succès.
5. Vérifier le clavier et les lecteurs d'écran.
6. Vérifier les petits écrans et desktop.
7. Ne pas introduire de nouvelle charte.

## Vérification

- Aucun élément ne déborde horizontalement.
- Les boutons principaux restent accessibles.
- Les targets tactiles sont suffisamment grandes.
- Le focus reste visible.
- Toutes les chaînes sont traduites.
