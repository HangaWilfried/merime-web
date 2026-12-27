# Frontend Performance

## Chargement initial

- Minimiser les JavaScript et CSS bloquants.
- Lazy-loader les pages secondaires.
- Préserver une app shell rapide.
- Éviter les bibliothèques lourdes dans le bundle initial.
- Pré-charger uniquement les ressources réellement nécessaires.

## Images

- Utiliser WebP ou AVIF lorsque possible.
- Fournir les dimensions avec hauteur et largeur.
- Utiliser des images responsive.
- Ne pas utiliser des fichiers de plus grande résolution que nécessaire.
- Charger les images hors écran en lazy.

## Bundles

- Séparer les features lourdes.
- Lazy-loader les bibliothèques Excel dans le module d'import.
- Lazy-loader les cartes ou géolocalisation si elles ne sont pas nécessaires immédiatement.
- Éviter les imports globaux qui chargent des bibliothèques entières.
- Vérifier régulièrement la taille des bundles.
