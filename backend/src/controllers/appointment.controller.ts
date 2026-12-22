import { Response } from 'express'
import { z } from 'zod'
import { AuthRequest } from '../middleware/auth.middleware'
import prisma from '../lib/prisma'
import { isWithinBookingHorizon } from './pro.controller'
import { toMinutes } from '../lib/slots'
import { PRIVATE_PRO_FIELDS } from '../lib/publicPro'
import { depositAmount, depositDueAt, depositMessage, depositUrl } from '../lib/deposit'
import { CLIENT_FOR_PRO } from '../utils/social'

const bookSchema = z.object({
  proId: z.string(),
  serviceId: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  notes: z.string().max(1000).optional(),
  guest: z
    .object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().email(),
      phone: z.string().trim().min(6).max(20),
    })
    .optional(),
})

// La cliente qui a réservé reçoit le lien de paiement, pas le reste des réglages de la pro
const PRO_FOR_BOOKING = { omit: { ...PRIVATE_PRO_FIELDS, paypalMe: false } } as const

function withDepositUrl<T extends { status: string; depositAmount: number | null; pro: { paypalMe: string | null } }>(appointment: T) {
  const { paypalMe, ...pro } = appointment.pro
  return { ...appointment, pro, depositUrl: depositUrl(appointment, paypalMe) }
}

// Rappel de l'acompte dans la messagerie de la cliente
async function sendDepositMessage(clientId: string, pro: { id: string; userId: string }, body: string) {
  const { id } = await prisma.conversation.upsert({
    where: { clientId_proId: { clientId, proId: pro.id } },
    update: { lastMessageAt: new Date() },
    create: { clientId, proId: pro.id },
  })
  await prisma.message.create({ data: { conversationId: id, senderId: pro.userId, body } })
}

export async function bookAppointment(req: AuthRequest, res: Response) {
  const parsed = bookSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Données invalides', errors: parsed.error.flatten() })
    return
  }
  const { proId, serviceId, date, startTime, notes, guest } = parsed.data

  // Une cliente connectée réserve avec son compte ; sinon il faut ses coordonnées
  const clientId = req.user?.role === 'CLIENT' ? req.user.userId : null
  if (!clientId && !guest) {
    res.status(400).json({ message: 'Indiquez votre nom, votre email et votre téléphone' })
    return
  }

  if (!isWithinBookingHorizon(date)) {
    res.status(400).json({ message: 'Les réservations sont possibles jusqu\'à 1 mois à l\'avance' })
    return
  }

  const service = await prisma.service.findUnique({ where: { id: serviceId }, include: { pro: true } })
  if (!service || !service.isActive || service.proId !== proId) {
    res.status(400).json({ message: 'Prestation introuvable' })
    return
  }

  const startMinutes = toMinutes(startTime)
  const endMinutes = startMinutes + service.durationMinutes
  const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`

  const dateObj = new Date(date)
  const nextDay = new Date(dateObj)
  nextDay.setUTCDate(nextDay.getUTCDate() + 1)

  // Le RDV doit tenir entièrement dans une plage de disponibilité (pas sur une pause)
  const ranges = await prisma.availability.findMany({ where: { proId, dayOfWeek: dateObj.getUTCDay() } })
  const fits = ranges.some((r) => startMinutes >= toMinutes(r.startTime) && endMinutes <= toMinutes(r.endTime))
  if (!fits) {
    res.status(409).json({ message: 'Ce créneau n\'est pas dans les horaires de la professionnelle' })
    return
  }

  // Vérifie qu'aucun RDV ne chevauche ce créneau
  const sameDay = await prisma.appointment.findMany({
    where: {
      proId,
      date: { gte: dateObj, lt: nextDay },
      status: { not: 'CANCELLED' },
    },
    select: { startTime: true, endTime: true },
  })
  const conflict = sameDay.some(
    (apt) => startMinutes < toMinutes(apt.endTime) && endMinutes > toMinutes(apt.startTime)
  )
  if (conflict) {
    res.status(409).json({ message: 'Ce créneau est déjà réservé' })
    return
  }

  // Montant et conditions figés à la réservation : la pro peut changer ses réglages ensuite
  const deposit = depositAmount(service.pro, service.price)
  const dueAt = deposit ? depositDueAt(service.pro.depositHours, date, startTime) : null
  const depositTerms = deposit ? service.pro.depositTerms : null

  const appointment = await prisma.appointment.create({
    data: {
      clientId,
      ...(!clientId && guest && {
        guestName: guest.name,
        guestEmail: guest.email,
        guestPhone: guest.phone,
      }),
      proId,
      serviceId,
      date: dateObj,
      startTime,
      endTime,
      notes,
      depositAmount: deposit,
      depositDueAt: dueAt,
      depositTerms,
    },
    include: { service: true, pro: PRO_FOR_BOOKING },
  })

  if (clientId && deposit && dueAt) {
    const body = depositMessage({ date: dateObj, startTime, depositAmount: deposit, depositDueAt: dueAt, depositTerms }, service.name)
    // Le rendez-vous est déjà pris : un message raté ne doit pas le faire échouer
    await sendDepositMessage(clientId, service.pro, body).catch((err) => console.error('Message d\'acompte non envoyé', err))
  }

  res.status(201).json(withDepositUrl(appointment))
}

export async function getMyAppointments(req: AuthRequest, res: Response) {
  const { upcoming } = req.query
  const now = new Date()

  const appointments = await prisma.appointment.findMany({
    where: {
      clientId: req.user!.userId,
      ...(upcoming === 'true' && { date: { gte: now } }),
      ...(upcoming === 'false' && { date: { lt: now } }),
    },
    include: { service: true, pro: PRO_FOR_BOOKING },
    orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
  })

  res.json(appointments.map(withDepositUrl))
}

export async function getProAppointments(req: AuthRequest, res: Response) {
  const pro = await prisma.proProfile.findUnique({ where: { userId: req.user!.userId } })
  if (!pro) {
    res.status(404).json({ message: 'Profil introuvable' })
    return
  }

  const appointments = await prisma.appointment.findMany({
    where: { proId: pro.id },
    // Jamais la fiche complète de la cliente (elle contient le hash du mot de passe)
    include: { service: true, client: { select: { ...CLIENT_FOR_PRO, phone: true } } },
    orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
  })

  res.json(appointments)
}

// Demandes à venir auxquelles la pro n'a pas encore répondu (bulle de notification)
export async function getProPendingCount(req: AuthRequest, res: Response) {
  const pro = await prisma.proProfile.findUnique({ where: { userId: req.user!.userId }, select: { id: true } })
  if (!pro) {
    res.json({ count: 0 })
    return
  }
  // Les dates des rendez-vous sont celles de Paris, enregistrées à minuit UTC
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' })
  const count = await prisma.appointment.count({
    where: { proId: pro.id, status: 'PENDING', date: { gte: new Date(`${today}T00:00:00Z`) } },
  })
  res.json({ count })
}

export async function updateAppointmentStatus(req: AuthRequest, res: Response) {
  const { status } = req.body
  if (!['CONFIRMED', 'CANCELLED'].includes(status)) {
    res.status(400).json({ message: 'Statut invalide' })
    return
  }

  const appointment = await prisma.appointment.findUnique({ where: { id: req.params.id } })
  if (!appointment) {
    res.status(404).json({ message: 'Rendez-vous introuvable' })
    return
  }

  // La cliente peut seulement annuler ses RDV ; la pro peut confirmer ou annuler les siens
  const pro = await prisma.proProfile.findUnique({ where: { userId: req.user!.userId } })
  const isClient = appointment.clientId === req.user!.userId
  const isPro = pro && appointment.proId === pro.id

  if (!isPro && !(isClient && status === 'CANCELLED')) {
    res.status(403).json({ message: 'Accès refusé' })
    return
  }

  const updated = await prisma.appointment.update({
    where: { id: req.params.id },
    // Réponse de la pro : la cliente avec compte en est prévenue sur le site
    data: { status, clientUnseen: !!isPro && !!appointment.clientId },
  })
  res.json(updated)
}

// Réponses des pros que la cliente n'a pas encore vues (notification)
export async function getMyUpdates(req: AuthRequest, res: Response) {
  const updates = await prisma.appointment.findMany({
    where: { clientId: req.user!.userId, clientUnseen: true },
    select: {
      id: true, status: true, date: true, startTime: true,
      service: { select: { name: true } }, pro: { select: { name: true } },
    },
    orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
  })
  res.json(updates)
}

export async function markMyUpdatesSeen(req: AuthRequest, res: Response) {
  await prisma.appointment.updateMany({
    where: { clientId: req.user!.userId, clientUnseen: true },
    data: { clientUnseen: false },
  })
  res.json({ ok: true })
}
