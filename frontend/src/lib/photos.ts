import { Specialty } from '../types'

// Photos d'ambiance provisoires (banque d'images gratuite Unsplash), à remplacer par celles de Zuri
const unsplash = (id: string, width: number) =>
  `https://images.unsplash.com/photo-${id}?w=${width}&q=75&auto=format&fit=crop`

export const HERO_PHOTO = unsplash('1519699047748-de8e457a634e', 1600)
export const PRO_PHOTO = unsplash('1562322140-8baeececf3df', 1000)
export const SHOP_PHOTO = unsplash('1596462502278-27bfdc403348', 1000)

export const SPECIALTY_PHOTOS: Record<Specialty, string> = {
  COIFFURE: unsplash('1580618672591-eb180b1a973f', 600),
  ESTHETIQUE: unsplash('1570172619644-dfd03ed5d881', 600),
  NAIL_ART: unsplash('1607779097040-26e80aa78e66', 600),
  MASSAGE: unsplash('1544161515-4ab6ce6db874', 600),
  MAQUILLAGE: unsplash('1512496015851-a90fb38ba796', 600),
}
