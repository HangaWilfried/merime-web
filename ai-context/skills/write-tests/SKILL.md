---
name: write-tests
description: Ajouter des tests unitaires, composants, E2E, SEO ou PWA adaptés à une modification.
---

# Write Tests

## Procédure

1. Identifier le risque principal de la modification.
2. Ajouter le niveau de test le plus proche du bug.
3. Ajouter un test Vitest pour les fonctions, composables, services ou validations.
4. Ajouter un test Vue Test Utils pour les composants interactifs.
5. Tester les succès et les échecs.
6. Ajouter un test Playwright si le parcours utilisateur est affecté.
7. Ajouter ou modifier les mappings WireMock nécessaires.
8. Ajouter un test SEO si les métadonnées sont affectées.
9. Exécuter les tests ciblés puis la suite minimale.

## WireMock

- Les tests E2E ne doivent pas appeler une API réelle.
- Ajouter un fichier JSON dans `wiremock/mappings/`.
- Ajouter une réponse volumineuse dans `wiremock/__files/` si nécessaire.
- Utiliser les scénarios pour les transitions de données.
- Réinitialiser les scénarios avant chaque test.

## Page Objects Playwright

- Créer un page object pour chaque parcours complexe.
- Centraliser les interactions.
- Utiliser les rôles accessibles dans les locators.
- Ne pas dupliquer les sélecteurs dans chaque test.

## Tests d'import

Tester:

- fichier accepté;
- fichier rejeté;
- nombre de lignes détectées;
- aperçu valide;
- erreurs de lignes;
- annulation;
- mise à jour existante;
- rapport d'erreurs;
- résultat final.
