import { z } from 'zod'
import prisma from './prisma'

// Les photos sont stockées en base : le disque du serveur est effacé à chaque redémarrage.
// Elles arrivent déjà réduites par le navigateur (environ 100 à 200 Ko).

// Adresse d'une photo envoyée par une pro ; null ou chaîne vide = pas de photo
export const photoUrlSchema = z
  .string()
  .regex(/^(\/uploads\/[a-z0-9]+)?$/, 'Photo invalide')
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? undefined : v || null))

// Type réel du fichier d'après ses premiers octets (le type annoncé peut mentir)
export function detectImageType(data: Buffer) {
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg'
  if (data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'image/png'
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'image/webp'
  return null
}

// Enregistre l'image et renvoie son adresse, ou null si le fichier n'est pas une image acceptée
export async function storePhoto(proId: string, data: Buffer) {
  const mimeType = detectImageType(data)
  if (!mimeType) return null
  const photo = await prisma.photo.create({
    data: { proId, mimeType, data: new Uint8Array(data) },
    select: { id: true },
  })
  return `/uploads/${photo.id}`
}

export async function deletePhoto(proId: string, photoUrl: string | null) {
  const id = photoUrl?.match(/^\/uploads\/([a-z0-9]+)$/)?.[1]
  if (id) await prisma.photo.deleteMany({ where: { id, proId } })
}
