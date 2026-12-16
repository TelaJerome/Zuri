import { Response } from 'express'
import { z } from 'zod'
import { AuthRequest } from '../middleware/auth.middleware'
import prisma from '../lib/prisma'

const feedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  message: z.string().trim().max(2000).default(''),
  name: z.string().trim().max(100).optional(),
  page: z.string().max(200).optional(),
})

// Ouvert à tous : une visiteuse peut aussi donner son avis
export async function createFeedback(req: AuthRequest, res: Response) {
  const parsed = feedbackSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Choisissez une note de 1 à 5', errors: parsed.error.flatten() })
    return
  }
  // Le compte a pu être supprimé depuis la connexion : l'avis est alors gardé sans compte
  const user = req.user
    ? await prisma.user.findUnique({ where: { id: req.user.userId }, select: { id: true } })
    : null
  await prisma.feedback.create({ data: { ...parsed.data, name: parsed.data.name || null, userId: user?.id ?? null } })
  res.status(201).json({ message: 'Merci pour votre avis' })
}

export async function listFeedback(_req: AuthRequest, res: Response) {
  const feedback = await prisma.feedback.findMany({
    include: { user: { select: { email: true, name: true, role: true, proProfile: { select: { name: true } } } } },
    orderBy: { createdAt: 'desc' },
    take: 500,
  })
  res.json(feedback)
}
