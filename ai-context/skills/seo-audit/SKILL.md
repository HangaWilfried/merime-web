---
name: seo-audit
description: Vérifier les métadonnées, l'indexation, les données structurées et les performances SEO.
---

# SEO Audit

## Procédure

1. Identifier les pages publiques et privées.
2. Vérifier les titres et descriptions uniques.
3. Vérifier les balises canonical.
4. Vérifier Open Graph et Twitter.
5. Vérifier `robots` et `noindex`.
6. Vérifier les données structurées.
7. Vérifier la sitemap et les liens internes.
8. Vérifier LCP, CLS, INP et la taille du bundle.
9. Vérifier le rendu HTML ou le pré-rendu.

## Échec automatique

Signaler:

- plusieurs pages publiques sans titre unique;
- URL canonique absente;
- page privée indexable;
- données privées exposées dans le HTML;
- données structurées invalides;
- liens internes cassés;
- images publiques sans taille;
- aucun sitemap.
