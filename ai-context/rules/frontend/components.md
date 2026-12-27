# Component Rules

## Priorités

- Vérifier les composants existants dans `shared/components/` avant de créer un nouveau composant.
- Vérifier les composants existants dans la feature avant d'en créer.
- Composer les composants existants avec Tailwind.
- Utiliser des éléments HTML sémantiques lorsque aucun composant adapté n'existe.

## Composants partagés

Un composant appartient à `shared/components/` seulement lorsqu'il est réellement utilisé ou prévu pour plusieurs features et qu'il ne contient aucune règle métier.

Exemples:

- bouton
- champ texte
- dialog
- bottom sheet
- pagination
- skeleton
- empty state
- toast
- image responsive

Exemples qui restent dans une feature:

- carte médicament
- fiche officine
- bilan d'import
- ligne d'inventaire

## Accessibilité

- Associer les labels aux champs.
- Utiliser des éléments sémantiques pour les liens, boutons, tableaux et formulaires.
- Fournir `aria-*` lorsque nécessaire.
- Maintenir un ordre de tabulation naturel.
- Ne pas utiliser une couleur seule pour communiquer un état.
- Toutes les interactions doivent être utilisables au clavier.
- Tous les dialogues doivent gérer le focus, l'échappement et le retour du focus.

## États obligatoires

Chaque composant chargé de données doit gérer:

- chargement;
- erreur;
- vide;
- succès;
- état désactivé ou permissions insuffisantes lorsque nécessaire.
