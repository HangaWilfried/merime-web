# PWA Guidelines

## Installation

- Fournir un manifeste Web App.
- Fournir des icônes 192 px, 512 px et maskable.
- Définir `display: standalone`.
- Fournir une couleur de thème et une couleur d'arrière-plan.
- Ajouter les meta Apple pertinentes.

## Service Worker

- Utiliser Vite PWA ou Workbox.
- Pré-cacher uniquement les ressources stables du shell.
- Utiliser une stratégie Network First ou Stale While Revalidate pour les ressources publiques.
- Ne pas mettre en cache les réponses API privées.
- Ne jamais mettre en cache les données de paiement, OTP, réservation ou dossier.
- Utiliser une stratégie de cache dédiée aux pharmacies publiques si les données peuvent devenir obsolètes.
- Afficher une bannière ou une notification lorsque une nouvelle version est disponible.
- Ne pas forcer l'actualisation sans action utilisateur.

## Hors ligne

- Afficher clairement les fonctions disponibles hors ligne.
- Prévoir des états hors ligne pour les écrans sensibles.
- Éviter de perdre les données de formulaires lors d'une coupure réseau.
- Retarder l'import de fichiers plutôt que de tenter une requête sans connexion.
- Proposer une page hors ligne accessible.

## Notifications

- Obtenir le consentement avant de demander les notifications.
- Décrire précisément la finalité.
- Ne pas demander les permissions au chargement initial.
- Protéger les tokens de notification côté backend.
