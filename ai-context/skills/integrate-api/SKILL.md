---
name: integrate-api
description: Intégrer un endpoint NestJS ou OpenAPI dans une feature Vue.
---

# Integrate API

## Procédure

1. Lire le contrat OpenAPI ou la spécification backend.
2. Ajouter les types dans la feature.
3. Ajouter ou générer le client API.
4. Créer le service de feature.
5. Créer les clés Query et les mutations.
6. Mapper les erreurs vers les clés i18n.
7. Ajouter les tests unitaires et E2E pertinents.

## Règles

- Aucun appel API direct depuis un composant d'affichage.
- Aucun secret dans le client.
- Pas de stockage sensible en localStorage.
- Invalider les requêtes après mutation.
- Supporter les erreurs réseau et les annulations.
