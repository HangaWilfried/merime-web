# SEO Guidelines

## Objectif

Merime doit être indexable sur les pages publiques pertinentes sans exposer les données privées des utilisateurs, des officines ou des réservations.

## Pages publiques prioritaires

- Accueil
- Recherche de médicaments
- Recherche de pharmacies
- Pharmacies de garde
- Fiche d'une pharmacie
- Pages légales
- Pages d'aide
- Pages administratives publiques uniquement si elles sont réellement publiques

## Pages à exclure de l'indexation

- Profil utilisateur
- Compte créé
- Compte connecté
- Détails de réservation
- Codes de retrait
- Paiements
- OTP
- Gestion du stock
- Import CSV/Excel
- Interfaces administratives
- Bottom sheets et états modaux

Ces pages privées doivent utiliser `noindex, nofollow` si elles peuvent être rendues côté navigateur.

## Métadonnées obligatoires

Chaque page publique doit définir:

- `<title>` unique;
- `<meta name="description">`;
- `<link rel="canonical">`;
- Open Graph title, description, type et image;
- Twitter card;
- `<html lang>`;
- robots appropriés;
- données structurées lorsque pertinent.

## Rendu

Le référencement exige une décision SSR ou pré-rendu pour les routes publiques importantes. Une SPA pure peut produire des métadonnées insuffisantes pour certains moteurs et réseaux sociaux.

Recommandation:

- préférer du pré-rendu SSG pour les pages fixes;
- considérer un SSR léger pour les fiches pharmacies et les listes dynamiques;
- si seul le client est utilisé, prévoir au minimum une génération statique des shell HTML avec métadonnées dynamiques avant le build.

Les données dynamiques doivent être accessibles au crawler ou régulièrement pré-rendues.

## URLs

- Utiliser des slugs lisibles.
- Ne pas utiliser les identifiants techniques nus dans les URLs publiques si un slug est possible.
- Conserver une seule URL canonique.
- Rediriger les variantes obsolètes.
- Éviter les doublons issus des paramètres de filtre.
- Utiliser les paramètres pour les filtres sans les rendre automatiquement canoniques.

Exemples:

```text
/medicaments/amoxicilline-500-mg
/pharmacies/pharmacie-du-centre
/pharmacies/garde
```

## Données structurées

Les pages de pharmacie peuvent utiliser `Organization`, `Pharmacy`, `LocalBusiness` ou le vocabulaire approprié validé par les schémas Schema.org.

Une pharmacie avec horaires et adresse doit exposer:

- nom;
- adresse;
- téléphone;
- coordonnées géographiques;
- horaires;
- indication de garde;
- URL canonique.

Ne jamais marquer comme disponible un produit qui n'est plus en stock.

## Performance SEO

- Images optimisées et dimensionnées.
- `loading="lazy"` sous le fold.
- `fetchpriority="high"` sur l'image principale.
- Pas de blocage réseau initial inutile.
- Aucun layout shift important.
- LCP inférieur à 2,5 secondes sur les connexions mobiles cibles.
- CLS inférieur à 0,1.
- INP inférieur à 200 ms.

## Sitemap et robots

- Générer un `sitemap.xml`.
- Générer les URLs publiques automatiquement.
- Séparer les pages privées de la sitemap.
- Fournir un `robots.txt`.
- Empêcher l'indexation des routes API, imports, paiements et comptes.
