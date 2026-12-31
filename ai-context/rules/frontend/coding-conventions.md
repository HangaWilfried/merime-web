# Coding Conventions

## TypeScript

- Activer TypeScript strict.
- Ne pas désactiver `noImplicitAny`, `noUnusedLocals`, `noUnusedParameters` ou les contrôles stricts.
- Ne jamais utiliser `any`.
- Préférer `unknown` puis un type guard ou Zod pour les données externes.
- Préférer les unions discriminées aux booléens ambigus.
- Documenter les types publics avec des noms métier explicites.

## Vue

- Utiliser exclusivement `<script setup lang="ts">`.
- Utiliser `defineProps`, `defineEmits` et les types TypeScript.
- Utiliser `ref`, `computed`, `watch`, `onMounted` et les APIs Composition API.
- Ne pas utiliser Options API dans les nouveaux fichiers.
- Garder les composants modestes: extraire un composable ou un composant lorsque le fichier dépasse une responsabilité.
- Préférer les props primitives ou les types métier aux objets génériques.

## Imports

- Utiliser l'alias `@/` pour tous les imports internes.
- Ne pas utiliser `../../../../frontend`.
- Grouper les imports externes avant les imports internes.
- Ne pas importer directement depuis les fichiers internes d'une autre feature.
- Utiliser les barrels publics des features.

## Formatage

- Utiliser Prettier.
- Respecter une largeur maximale proche de 100 caractères.
- Ne pas maintenir deux styles de ponctuation ou d'indentation dans le même fichier.
- Éviter les commentaires dans le code; le code doit être auto-documenté.
- Les commentaires sont réservés aux décisions non évidentes que le nommage ne peut pas exprimer.

## Formulaires

- Utiliser **VeeValidate** (`useForm`, `useField`) combiné avec **Yup** (`@vee-validate/yup`) pour la validation des formulaires.
- Réutiliser les composants de formulaire partagés sous `src/shared/ui/` (`FormField`, `PhoneInput`, `PasswordInput`, `Input`, `Select`, `Combobox`) plutôt que de dupliquer le couple label + champ + message d'erreur.

## Erreurs

- Afficher les erreurs API sans exposer de détails techniques sensibles.
- Mapper les erreurs métier vers des clés i18n.
- Les erreurs réseau doivent avoir un état visible avec une possibilité de réessayer.
