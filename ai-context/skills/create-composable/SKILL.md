---
name: create-composable
description: Extraire une logique Vue réutilisable dans un composable typé.
---

# Create Composable

## Procédure

1. Vérifier qu'une logique similaire n'existe pas déjà.
2. Définir une seule responsabilité.
3. Utiliser le préfixe `use`.
4. Typifier les paramètres et la valeur de retour.
5. Nettoyer les ressources créées.
6. Tester les cas principaux avec Vitest.

## À éviter

- Un composable utilisé une seule fois dans un seul composant.
- Un wrapper inutile autour de Pinia ou TanStack Query.
- Une logique API dupliquée.
- Un état serveur conservé dans un `ref` sans raison.
