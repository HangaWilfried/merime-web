# Inventory Display Rules

## Quantités à distinguer

Ne jamais utiliser un libellé générique comme « stock » lorsque l'interface doit différencier:

- **Stock physique**: unités réellement présentes dans l'officine.
- **Stock réservé**: unités affectées à des réservations qui ne sont pas encore remises.
- **Disponible à la réservation**: stock physique moins stock réservé.

Exemple: 10 unités physiques et 2 réservées signifient 8 disponibles à la réservation. Les 10 unités sont toujours présentes dans l'officine.

## Affichage par audience

- Dans la gestion d'inventaire de l'officine, afficher les quantités physiques, réservées et disponibles avec des libellés explicites.
- Dans la recherche patient, afficher la quantité ou l'état disponible à la réservation, jamais le stock physique brut.
- Ne pas faire croire à l'officine qu'une réservation a déjà été remise ou vendue.
- Après confirmation de remise, le stock physique et le stock réservé diminuent ensemble; la quantité disponible est recalculée.

## États et cohérence

- À la création d'une réservation, la quantité disponible diminue, mais le stock physique reste inchangé.
- Si l'officine indique « Indisponible », la quantité réservée est libérée et la disponibilité est recalculée.
- L'interface doit actualiser les quantités après création, refus ou remise d'une réservation.
- Le compte à rebours de deux heures dans « Code de retrait » indique le délai de maintien au comptoir. À son expiration, la réservation expire et le stock réservé redevient disponible.
- La remise avant l'échéance diminue le stock physique et le stock réservé; l'expiration libère uniquement le stock réservé et ne diminue pas le stock physique.
- Le libellé « Pass expiré » de l'état d'erreur Stitch désigne l'expiration de cette réservation, pas celle du paiement de déblocage des résultats.

## Clarté

- Associer les nombres à des libellés visibles et traduits.
- Ne pas afficher uniquement un chiffre qui pourrait désigner le stock physique ou le stock disponible.
- Conserver les quantités et statuts distincts dans les cartes, tableaux, filtres et exports.
