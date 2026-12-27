---
name: create-page
description: Créer une page Vue 3 dans une feature avec route, SEO, états et responsive.
---

# Create Page

## Procédure

1. Lire les règles de route, UI, i18n et SEO.
2. Identifier si la page est publique ou privée.
3. Choisir la feature propriétaire.
4. Utiliser `<script setup lang="ts">`.
5. Ajouter les composants locaux et les composants partagés nécessaires.
6. Définir les états chargement, vide, erreur et succès.
7. Ajouter les métadonnées SEO si la page est publique.
8. Ajouter `noindex` si la page est privée.
9. Lazy-loader la page depuis le routeur.
10. Ajouter au moins un test.

## Vérification

- Aucun texte visible non traduit.
- Aucun appel API dans le markup.
- Aucun état privé indexable.
- Page responsive et accessible.
- Métadonnées uniques pour une page publique.
