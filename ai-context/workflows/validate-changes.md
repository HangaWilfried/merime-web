# Workflow: Valider les modifications

## Validation obligatoire

```bash
npm run type-check
npm run lint
npm run test
npm run test:unit
npm run build
```

## Tests unitaires

- Exécuter Vitest avec jsdom.
- Vérifier les composables, validators, services et composants.
- Les composants doivent être montés avec Vue Test Utils.
- Les providers Vue Router, Pinia, Vue I18n et TanStack Query doivent être représentés.
- Aucun test unitaire ne doit appeler une API réelle.

## Tests E2E

- Exécuter WireMock avant Playwright.
- Vérifier que les API sont ciblées sur WireMock.
- Réinitialiser les scénarios WireMock entre les tests.
- Exécuter Playwright sur les parcours critiques.
- Conserver les rapports JUnit et HTML.
- Vérifier que les tests échoués produisent une capture.

## GitHub Actions

Les workflows pourront être ajoutés ultérieurement. La validation devra vérifier:

- type-check;
- lint;
- Vitest;
- build;
- démarrage WireMock;
- Playwright;
- rapports Playwright.

## Validation visuelle

- Tester 390 px de large.
- Tester au moins une tablette.
- Tester une largeur desktop.
- Vérifier les bottom sheets.
- Vérifier les états chargement, vide, erreur et succès.
- Vérifier les textes et le focus clavier.

## Validation SEO

Pour toute page publique:

- vérifier le titre;
- vérifier la description;
- vérifier la canonical;
- vérifier Open Graph;
- vérifier les données structurées;
- vérifier `robots.txt`;
- vérifier la sitemap;
- vérifier le rendu sur build de production.

## Validation PWA

- Vérifier l'installation;
- vérifier le manifeste;
- vérifier les icônes;
- vérifier le service worker;
- vérifier les ressources hors ligne;
- vérifier qu'aucune donnée privée n'est mise en cache.
