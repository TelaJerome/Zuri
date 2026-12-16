// Champs d'une fiche pro jamais envoyés aux clientes ni aux visiteuses :
// le SIRET est facultatif et ne doit faire aucune différence côté public ;
// le lien PayPal n'est donné qu'à une cliente qui a réservé (voir lib/deposit).
export const PRIVATE_PRO_FIELDS = { siret: true, siretVerified: true, paypalMe: true } as const
