import { Specialty } from '../types'

// Photos d'ambiance provisoires (banque d'images gratuite Unsplash), à remplacer par celles de Zuri
const unsplash = (id: string, width: number) =>
  `https://images.unsplash.com/photo-${id}?w=${width}&q=75&auto=format&fit=crop`

export const HERO_PHOTO = unsplash('1519699047748-de8e457a634e', 1600)
export const PRO_PHOTO = unsplash('1562322140-8baeececf3df', 1000)
export const SHOP_PHOTO = unsplash('1596462502278-27bfdc403348', 1000)

export const SPECIALTY_PHOTOS: Record<Specialty, string> = {
  COIFFURE: unsplash('1702236240794-58dc4c6895e5', 600),
  ESTHETIQUE: unsplash('1693004927824-f2623bbedc8b', 600),
  NAIL_ART: unsplash('1633955726992-2b7c0d2d2a69', 600),
  MASSAGE: unsplash('1701917084224-cb59235d1d69', 600),
  MAQUILLAGE: unsplash('1648671095177-d00c1f6264e9', 600),
}
