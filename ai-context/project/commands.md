# Commandes Frontend

Les scripts suivants sont les conventions attendues pour le futur projet.

```bash
npm install
npm run dev
npm run build
npm run preview
npm run type-check
npm run lint
npm run format
npm run test
npm run test:watch
npm run test:unit
npm run test:e2e
npm run test:e2e:ci
npm run analyze
```

## Tests frontend

```bash
# Vitest avec jsdom
npm run test:unit

# Playwright avec interface locale
npm run test:e2e

# Playwright pour CI
npm run test:e2e:ci
```

Avant les tests E2E:

```bash
docker compose up -d wiremock
```

Tous les appels API des tests E2E doivent pointer vers WireMock. Les mappings sont conservés dans `wiremock/mappings/` et les réponses volumineuses dans `wiremock/__files/`.

## Validation minimale

Avant chaque livraison:

```bash
npm run type-check
npm run lint
npm run test
npm run test:unit
npm run build
```

Les changements SEO ou PWA doivent également être vérifiés en build de production avec `npm run preview`.
