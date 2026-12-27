# Testing Rules

## Types de tests

- Unitaires Vitest pour les fonctions, services, composables et validations.
- Composants avec Vue Test Utils et Vitest pour les interactions Vue et les états visibles.
- E2E Playwright pour les parcours critiques.
- WireMock pour simuler toutes les API dans les tests E2E.
- Tests SEO pour les métadonnées et le rendu HTML.
- Tests PWA pour le manifeste et le service worker.

## Emplacement des tests unitaires

- Placer les tests unitaires à côté des sources.
- Utiliser `.spec.ts` ou `.test.ts`.
- Utiliser `.spec.ts` pour les composants Vue dans la même feature.
- Ajouter les tests dans les modules concernés plutôt que dans un dossier global unique.

Exemples:

```text
features/search/components/MedicineCard.spec.ts
features/search/composables/useMedicineSearch.spec.ts
features/import/validation/importSchema.spec.ts
features/import/services/importApi.spec.ts
```

## Vitest et Vue Test Utils

- Vitest avec jsdom est le runner unitaire.
- Vue Test Utils rend les composants Vue.
- Utiliser `mount()` ou `shallowMount()` selon le niveau d'isolation voulu.
- Monter avec les plugins nécessaires: Vue Router, Pinia, Vue I18n et TanStack Query.
- Utiliser des contrats typés pour les données mockées.
- Ne pas utiliser `any`.
- Ne pas faire de test unitaire avec un appel réseau réel.
- Tester les interactions, les événements émis et les états visibles.

## Mocking des API

- Utiliser `vi.mock()` ou `vi.fn()` pour les services frontend dans les tests unitaires.
- Mock ou stub les retours de TanStack Query avec des types identiques aux contrats API.
- Ne pas dupliquer le mapping backend dans les mocks.
- Fournir des fixtures typées réutilisables.

## Playwright

- Playwright doit couvrir les parcours utilisateurs complets.
- Les tests doivent utiliser le rôle de navigateur réel et les contrôles accessibles.
- Les sélecteurs doivent privilégier les rôles, labels et textes accessibles.
- Éviter les sélecteurs CSS fragiles basés sur les classes.
- Conserver les locators dans des page objects par feature.
- Exécuter un seul worker si les scénarios WireMock partagent des états.

Structure attendue:

```text
e2e/
├── fixtures/
├── pages/
├── search.spec.ts
├── reservation.spec.ts
├── payment.spec.ts
├── import.spec.ts
└── admin.spec.ts
```

## WireMock

- WireMock est obligatoire pour les tests E2E frontend.
- Tous les appels API externes doivent être dirigés vers WireMock.
- Les mappings WireMock doivent être des fichiers versionnés sous `wiremock/mappings/`.
- Les gros corps HTTP doivent être placés dans `wiremock/__files/`.
- Utiliser les scénarios WireMock pour les flux dépendants d'état.
- Réinitialiser les scénarios entre les tests.
- Ne pas programmer les stubs depuis les fichiers Playwright.
- Ne pas appeler directement les vrais services backend depuis la suite E2E.

Structure attendue:

```text
wiremock/
├── mappings/
├── __files/
├── README.md
└── set-state.sh
```

Exemple de flux couvert:

```text
créer une réservation
  -> transition WireMock
  -> liste mise à jour
  -> statut visible dans Playwright
```

## Configuration Playwright

- `baseURL` local doit cibler le serveur Vite.
- Les variables d'environnement doivent pointer tous les clients API vers WireMock.
- En local, lancer les tests navigateur avec Chromium, Firefox et WebKit.
- En CI, exécuter au moins Chromium; les GitHub Actions pourront être ajoutées ultérieurement.
- Enregistrer les captures uniquement en cas d'échec.
- Conserver les rapports JUnit et HTML.
- Définir `workers: 1` lorsque des scénarios WireMock partagés sont utilisés.

Scripts attendus:

```json
{
  "test:unit": "TZ=Africa/Douala vitest --environment jsdom",
  "test:e2e": "playwright test --ui",
  "test:e2e:ci": "playwright test"
}
```

Le fuseau horaire des tests unitaires doit être fixé à `Africa/Douala` afin que les résultats correspondent au CI et aux données locales.

## GitHub

- Le dépôt frontend sera hébergé sur GitHub.
- Aucun secret ne doit être committé.
- Les fixtures doivent être publiques ou anonymisées.
- Les variables API de test doivent être déclarées dans l'environnement Playwright, pas dans le code.
- GitHub Actions sera ajouté plus tard pour:
  - les tests unitaires;
  - le lint et le type-check;
  - le build;
  - Playwright avec WireMock;
  - la génération des rapports;
  - le contrôle des dépendances.

## Parcours critiques

- Recherche de médicament.
- Recherche de pharmacies de garde.
- Création de réservation.
- Paiement Mobile Money.
- Connexion OTP.
- Mise à jour du stock.
- Import CSV/Excel.
- Prévisualisation d'import.
- Validation administrative.
- Gestion des doublons.
- Accès refusé à une autre officine.
- Export du rapport d'erreurs.
- Passage hors ligne d'une page PWA.

## Règles

- Ne pas tester uniquement les valeurs statiques.
- Tester les interactions et les états d'erreur.
- Ajouter un test E2E pour chaque modification du parcours principal.
- Ajouter un test unitaire pour chaque composable, validation ou transformation complexe.
- Ajouter un test Vue Test Utils pour les composants avec interactions.
- Ajouter des fixtures WireMock pour tout nouvel endpoint utilisé par Playwright.
- Ne jamais laisser un test E2E dépendre d'une API externe réelle.
- Les tests peuvent utiliser des fixtures mais ne doivent pas exposer de secrets.
- Les tests SEO doivent vérifier les URLs canoniques, les titres uniques et les données structurées.
- Vérifier que les cas privés utilisent `noindex` lorsqu'ils sont rendus.
