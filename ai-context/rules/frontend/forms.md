# Form Rules

## Validation

- Utiliser Zod pour toutes les validations externes ou formulaires.
- Les schémas Zod doivent être proches du domaine métier.
- Les traductions d'erreurs doivent passer par Vue I18n.
- Ne pas utiliser uniquement les attributs HTML `required`.
- Valider côté client pour l'expérience utilisateur et côté serveur pour la sécurité.

## Gestion des formulaires

- Utiliser une structure contrôlée Vue cohérente.
- Activer les boutons de soumission uniquement lorsque le formulaire est valide.
- Afficher les erreurs sous les champs concernés.
- Afficher les erreurs globales dans une zone accessible.
- Désactiver et afficher un chargement pendant les mutations.
- Réinitialiser seulement les champs autorisés après un succès.
- Empêcher les soumissions multiples.

## Imports CSV/Excel

- Vérifier l'extension et la taille du fichier côté navigateur.
- Afficher les colonnes attendues dans un modèle téléchargeable.
- Exécuter un premier passage `dry run` côté backend.
- Afficher le nombre de nouvelles lignes, mises à jour et erreurs.
- Permettre l'annulation avant exécution.
- Permettre le téléchargement du rapport d'erreurs.
- Ne jamais bloquer le navigateur sur des fichiers volumineux.
