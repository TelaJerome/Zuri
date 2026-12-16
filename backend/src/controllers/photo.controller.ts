import { Request, Response } from 'express'
import { AuthRequest } from '../middleware/auth.middleware'
import prisma from '../lib/prisma'
import { storePhoto } from '../lib/photos'

export async function servePhoto(req: Request, res: Response) {
  const photo = await prisma.photo.findUnique({ where: { id: req.params.id } })
  if (!photo) {
    res.status(404).json({ message: 'Photo introuvable' })
    return
  }
  res.set({
    'Content-Type': photo.mimeType,
    'X-Content-Type-Options': 'nosniff',
    // Une photo ne change jamais : une nouvelle image reçoit une nouvelle adresse
    'Cache-Control': 'public, max-age=31536000, immutable',
  })
  res.send(Buffer.from(photo.data))
}

// Photo de prestation ou de produit : renvoie l'adresse, à joindre ensuite à la prestation ou au produit
export async function uploadImage(req: AuthRequest, res: Response) {
  if (!req.file) {
    res.status(400).json({ message: 'Aucun fichier envoyé' })
    return
  }
  const pro = await prisma.proProfile.findUnique({ where: { userId: req.user!.userId }, select: { id: true } })
  if (!pro) {
    res.status(404).json({ message: 'Profil introuvable' })
    return
  }
  const photoUrl = await storePhoto(pro.id, req.file.buffer)
  if (!photoUrl) {
    res.status(400).json({ message: 'Format non accepté : choisissez une image JPG, PNG ou WebP' })
    return
  }
  res.status(201).json({ photoUrl })
}
