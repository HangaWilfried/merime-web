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

## Fidélité stricte aux maquettes Stitch

- **Lecture obligatoire dans la session courante** : avant d'écrire ou de modifier un composant d'interface, toujours relire le HTML exact des écrans Stitch concernés (y compris après une reprise ou compaction de contexte — ne jamais coder de mémoire).
- **Respect structurel complet** : reproduire exactement la structure du design (présence ou absence de carte englobante, présence ou absence de sous-titre, ordre des champs, champs combinés comme `Dosage + Unité`, type de contrôle tel que sélecteur ou chips pill).
- **Navigation et en-têtes mobiles** :
  - Vérifier systématiquement sur la maquette si la barre de navigation mobile (tab bar) doit être **masquée** (utiliser `hide-mobile-nav` sur `AppShell` pour les formulaires et pages de détail) ou **affichée**.
  - Tout en-tête `sticky top-0` doit avoir un fond opaque (`bg-background` sur mobile, `lg:bg-card` sur desktop) afin que le contenu défilant ne se mélange jamais au titre.
  - Les écrans avec barre d'actions fixe en bas (`Annuler` / `Créer`, etc.) doivent utiliser une barre `sticky bottom-0` dédiée avec boutons `rounded-full`.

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

- Ne pas coder une interface de mémoire ou improviser un formulaire/layout générique sans avoir relu le HTML Stitch exact dans la session courante.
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
