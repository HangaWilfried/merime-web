# UI Design Rules

## Références obligatoires

Avant toute création ou modification d'interface:

- vérifier les maquettes Stitch du projet Merime;
- utiliser les 390 px comme largeur mobile de référence;
- réutiliser les couleurs, espacements, typographie et motifs visibles;
- vérifier les bottom sheets, états vide, chargement, succès et erreur;
- vérifier les écrans desktop ou élargir le responsive sans déformer l'interface mobile.

## Charte Merime visible dans les maquettes

- Couleur principale: vert `#006B5E`.
- Surface principale: `#F8FAF9`.
- Inter comme typographie principale.
- Coins arrondis: 8, 12, 16 et 24 px selon le niveau.
- Bottom sheets pour les choix secondaires.
- Boutons fixes en bas pour les actions principales.
- États success, warning et error clairement distingués.

## Interdictions

- Ne pas inventer une nouvelle palette.
- Ne pas remplacer les composants par des éléments natifs sans raison.
- Ne pas introduire une nouvelle famille d'icônes.
- Ne pas modifier les positions et hiérarchies établies sans nécessité fonctionnelle.
- Ne pas afficher des textes non traduits.

## Responsive

- Construire d'abord pour mobile.
- Garder une largeur maximale adaptée sur desktop.
- Utiliser les breakpoints Tailwind sans dupliquer le markup.
- Éviter les débordements horizontaux.
- Adapter les tableaux en cartes ou en défilement contrôlé.

## Accessibilité

- Contraste suffisant.
- Labels et descriptions accessibles.
- Focus visible.
- Navigation clavier.
- Cibles tactiles minimum recommandée de 44 px.
- Aucun geste uniquement gestuel.
