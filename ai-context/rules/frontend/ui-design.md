# UI Design Rules

## Références obligatoires

Avant toute création ou modification d'interface:

- vérifier les maquettes Stitch du projet Merime;
- utiliser les 390 px comme largeur mobile de référence;
- réutiliser les couleurs, espacements, typographie et motifs visibles;
- vérifier les bottom sheets, états vide, chargement, succès et erreur;
- vérifier les écrans desktop ou élargir le responsive sans déformer l'interface mobile.

## Récupération des maquettes Stitch

Ne crée aucun nouveau design et n’appelle surtout pas `generate_screen_from_text`. Utilise uniquement
`list_projects`, `list_screens`, `fetch_screen_code` et `fetch_screen_image` pour récupérer l’écran
exact [Nom de l’écran]. Affiche-moi d’abord son ID et son contenu avant de modifier le code de mon
projet. Si un outil échoue ou renvoie un résultat vide, arrête-toi et donne-moi l’erreur brute au
lieu d’improviser.

## Charte Merime visible dans les maquettes

- Couleur principale: vert `#006B5E`.
- Surface principale: `#F8FAF9`.
- Inter comme typographie principale.
- Coins arrondis: 8, 12, 16 et 24 px selon le niveau.
- Bottom sheets pour les choix secondaires.
- Boutons fixes en bas pour les actions principales.
- États success, warning et error clairement distingués.

## Priorité aux composants shadcn-vue

- Privilégier systématiquement les composants **shadcn-vue** (`src/shared/ui/`) pour tous les contrôles interactifs et conteneurs : boutons (`Button`), champs texte (`Input`), listes déroulantes (`Select`), sélecteurs avec recherche (`Combobox`), cartes (`Card`), badges (`Badge`), modales / bottom sheets (`Dialog` / `Sheet`), etc.
- Éviter d'utiliser directement les éléments HTML natifs (`<button>`, `<input>`, `<select>`, `<textarea>`) dans `src/features/` lorsqu'un composant `shadcn-vue` équivalent existe ou peut être ajouté dans `src/shared/ui/`.
- **Liens stylés en bouton** : ne jamais imbriquer un `<RouterLink>` ou `<a>` dans un `<Button>` ; appliquer directement `buttonVariants(...)` sur le `<RouterLink>` (ou `<a>`).
- **Navigation déclarative** : si la destination d'une redirection ou d'un retour est fixe (ex. page d'accueil ou route précise), utiliser un `<RouterLink>` déclaratif sans `@click="router.push(...)"` ni `@click="router.back()"`.
- **Contournement encadré** : cette règle peut être contournée uniquement lorsque c'est réellement nécessaire (comportement natif spécifique, contrainte mobile/accessibilité ou limitation technique non couverte par `reka-ui`), en justifiant l'exception par un bref commentaire (et `<!-- eslint-disable-next-line vue/no-restricted-html-elements -- raison -->` si applicable).

## Interdictions

- Ne pas inventer une nouvelle palette.
- Ne pas remplacer les composants `shadcn-vue` par des éléments natifs sans justification.
- Ne pas introduire une nouvelle famille d'icônes.
- Ne pas modifier les positions et hiérarchies établies sans nécessité fonctionnelle.
- Ne pas afficher des textes non traduits.

## Responsive

- Construire d'abord pour mobile (référence 390 px issue des maquettes Stitch).
- Sur PC / desktop, utiliser un layout inspiré directement de **shadcn/vue** (coque applicative avec barre latérale / en-tête et zone de contenu structurée) en s'appuyant sur la bibliothèque **shadcn-vue** (`src/shared/ui/` et icônes `@lucide/vue`).
- Garder les tokens Merime (couleurs, typographie, rayons) sur l'ensemble des composants shadcn-vue.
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
