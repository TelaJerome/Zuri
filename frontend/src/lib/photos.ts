import { Specialty } from '../types'

// Photos d'ambiance provisoires (banque d'images gratuite Unsplash), à remplacer par celles de Zuri
const unsplash = (id: string, width: number) =>
  `https://images.unsplash.com/photo-${id}?w=${width}&q=75&auto=format&fit=crop`

export const HERO_PHOTO = unsplash('1519699047748-de8e457a634e', 1600)
export const PRO_PHOTO = unsplash('1562322140-8baeececf3df', 1000)
export const SHOP_PHOTO = unsplash('1596462502278-27bfdc403348', 1000)

export const SPECIALTY_PHOTOS: Record<Specialty, string> = {
  COIFFURE: unsplash('1652095319417-4bf8a0de1a3d', 600),
  ESTHETIQUE: unsplash('1778517436057-4ed5f9fe95bd', 600),
  NAIL_ART: unsplash('1770113810012-7ec454519a53', 600),
  MASSAGE: unsplash('1643543162426-c3d8d948fe43', 600),
  MAQUILLAGE: unsplash('1669040084821-097235fe53ff', 600),
}
