import { Specialty } from '@prisma/client'
import { Request, Response } from 'express'
import { z } from 'zod'
import { AuthRequest } from '../middleware/auth.middleware'
import prisma from '../lib/prisma'
import { geocode } from '../utils/geocode'
import { isValidSiret } from '../utils/siret'
import { instagramSchema, snapchatSchema, tiktokSchema } from '../utils/social'
import { depositSchema } from '../lib/deposit'
import { PRIVATE_PRO_FIELDS } from '../lib/publicPro'
import { deletePhoto, photoUrlSchema, storePhoto } from '../lib/photos'
import { addDays, bookableSlots, parisNow, toMinutes, wallTime } from '../lib/slots'

const updateProfileSchema = z.object({
  name: z.string().min(2).optional(),
  bio: z.string().optional(),
  city: z.string().min(2).optional(),
  // Chaîne vide = adresse retirée (la pro est alors placée au centre de sa ville)
  address: z.string().trim().max(200).optional(),
  postalCode: z.string().trim().regex(/^(\d{5})?$/, 'Code postal à 5 chiffres').optional(),
  // Chaîne vide = SIRET retiré ; jamais affiché aux clientes
  siret: z.string().transform((s) => s.replace(/\s/g, '')).optional(),
  // Chaîne vide = réseau retiré de la fiche
  instagram: instagramSchema.optional(),
  tiktok: tiktokSchema.optional(),
  snapchat: snapchatSchema.optional(),
  deposit: depositSchema.optional(),
  specialties: z
    .array(z.enum(['COIFFURE', 'ESTHETIQUE', 'NAIL_ART', 'MASSAGE', 'MAQUILLAGE']))
    .optional(),
})

const serviceSchema = z.object({
  // Présent pour une prestation déjà enregistrée, absent pour une nouvelle
  id: z.string().optional(),
  name: z.string().min(2),
  price: z.number().positive(),
  durationMinutes: z.number().int().positive(),
  description: z.string().nullable().optional(),
  photoUrl: photoUrlSchema,
})

// Jusqu'à 2 plages par jour (ex. matin et après-midi, avec une pause entre les deux).
// dayOfWeek suit la convention JavaScript : 0 = dimanche, 1 = lundi… 6 = samedi.
const MAX_RANGES_PER_DAY = 2
const availabilitySchema = z.array(
  z.object({
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
  })
)

// Réservation possible d'aujourd'hui jusqu'à 1 mois à l'avance (même limite que le calendrier)
export const BOOKING_HORIZON_MONTHS = 1

// La date « AAAA-MM-JJ » est-elle dans la période réservable ?
export function isWithinBookingHorizon(date: string) {
  // Le jour de Paris : après minuit, le serveur (en UTC) est encore la veille
  const today = parisNow().slice(0, 10)
  const max = new Date(`${today}T00:00:00Z`)
  max.setUTCMonth(max.getUTCMonth() + BOOKING_HORIZON_MONTHS)
  return date >= today && date <= max.toISOString().slice(0, 10)
}

// Message d'erreur si les plages d'un même jour sont incohérentes, sinon null
function availabilityError(ranges: { dayOfWeek: number; startTime: string; endTime: string }[]) {
  for (let day = 0; day < 7; day++) {
    const dayRanges = ranges
      .filter((r) => r.dayOfWeek === day)
      .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
    if (dayRanges.length > MAX_RANGES_PER_DAY) return `${MAX_RANGES_PER_DAY} plages maximum par jour`
    for (let i = 0; i < dayRanges.length; i++) {
      if (toMinutes(dayRanges[i].startTime) >= toMinutes(dayRanges[i].endTime)) {
        return 'Chaque plage doit finir après son début'
      }
      if (i > 0 && toMinutes(dayRanges[i].startTime) < toMinutes(dayRanges[i - 1].endTime)) {
        return 'Les plages d\'un même jour ne doivent pas se chevaucher'
      }
    }
  }
  return null
}

// Jours affichés dans la liste des pros : à partir de demain, ou d'aujourd'hui si une session a des places
const PREVIEW_DAYS = 3

export async function listPros(req: Request, res: Response) {
  const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
  const search = text(req.query.search)
  const city = text(req.query.city)
  const specialty = text(req.query.specialty)
  if (specialty && !(specialty in Specialty)) { res.json([]); return }

  const now = parisNow()
  const today = now.slice(0, 10)
  const days = Array.from({ length: PREVIEW_DAYS + 1 }, (_, i) => addDays(today, i))

  const pros = await prisma.proProfile.findMany({
    where: {
      isActive: true,
      ...(specialty && { specialties: { has: specialty as Specialty } }),
      AND: [
        city
          ? { OR: [{ city: { contains: city, mode: 'insensitive' } }, { postalCode: { startsWith: city } }] }
          : {},
        search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { city: { contains: search, mode: 'insensitive' } },
                { bio: { contains: search, mode: 'insensitive' } },
                { services: { some: { isActive: true, name: { contains: search, mode: 'insensitive' } } } },
              ],
            }
          : {},
      ],
    },
    omit: PRIVATE_PRO_FIELDS,
    include: {
      services: { where: { isActive: true }, orderBy: { price: 'asc' } },
      availabilities: true,
      unavailableDates: { select: { startDate: true, endDate: true } },
      sessions: { where: { endsAt: { gt: now } } },
      appointments: {
        // Avec la veille et le lendemain : un rendez-vous de nuit déborde sur le jour d'à côté
        where: {
          date: { gte: new Date(addDays(today, -1)), lte: new Date(addDays(today, PREVIEW_DAYS + 1)) },
          status: { not: 'CANCELLED' },
        },
        select: { date: true, startTime: true, endTime: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  // Seul le résumé matin / après-midi est envoyé, pas les rendez-vous ni les absences
  res.json(
    pros.map(({ services, availabilities, unavailableDates, sessions, appointments, ...pro }) => {
      const duration = services.length ? Math.min(...services.map((s) => s.durationMinutes)) : 30
      const preview = days.map((day) => {
        const slots = services.length === 0
          ? []
          : bookableSlots({ day, availabilities, absences: unavailableDates, sessions, appointments, duration, now })
              .filter((s) => s.available)
        const some = (from: string, to: string) => slots.some((s) => s.time >= from && s.time < to)
        return {
          date: day,
          morning: some('06:00', '12:00'),
          afternoon: some('12:00', '20:00'),
          night: some('00:00', '06:00') || some('20:00', '24:00'),
        }
      })
      const openToday = preview[0].morning || preview[0].afternoon || preview[0].night
      return {
        ...pro,
        services: services.slice(0, 1),
        nextDays: openToday ? preview.slice(0, PREVIEW_DAYS) : preview.slice(1),
      }
    })
  )
}

export async function getProById(req: Request, res: Response) {
  const pro = await prisma.proProfile.findUnique({
    where: { id: req.params.id, isActive: true },
    omit: PRIVATE_PRO_FIELDS,
    include: {
      services: { where: { isActive: true } },
      availabilities: { orderBy: { dayOfWeek: 'asc' } },
      // Pour griser les jours d'absence dans le calendrier (le motif reste privé)
      unavailableDates: { select: { startDate: true, endDate: true } },
      sessions: { where: { endsAt: { gt: parisNow() } }, orderBy: { startsAt: 'asc' } },
      products: { where: { isActive: true } },
    },
  })
  if (!pro) {
    res.status(404).json({ message: 'Professionnel introuvable' })
    return
  }
  res.json(pro)
}

export async function updateMyProfile(req: AuthRequest, res: Response) {
  const parsed = updateProfileSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Données invalides', errors: parsed.error.flatten() })
    return
  }

  const pro = await prisma.proProfile.findUnique({ where: { userId: req.user!.userId } })
  if (!pro) {
    res.status(404).json({ message: 'Profil professionnel introuvable' })
    return
  }

  // Champ absent = inchangé ; chaîne vide = effacé
  const address = parsed.data.address === undefined ? pro.address : parsed.data.address || null
  const postalCode = parsed.data.postalCode === undefined ? pro.postalCode : parsed.data.postalCode || null
  const city = parsed.data.city ?? pro.city
  const { deposit, ...fields } = parsed.data
  const data: { [key: string]: unknown } = { ...fields, address, postalCode }

  // Les réglages sont gardés même si l'acompte est désactivé
  if (deposit) {
    data.depositEnabled = deposit.enabled
    data.paypalMe = deposit.paypalMe || null
    data.depositValue = deposit.value
    data.depositPercent = deposit.percent
    data.depositHours = deposit.hours
    data.depositTerms = deposit.terms || null
  }

  for (const network of ['instagram', 'tiktok', 'snapchat'] as const) {
    if (parsed.data[network] === '') data[network] = null
  }

  if (parsed.data.siret !== undefined) {
    const siret = parsed.data.siret || null
    if (siret && !isValidSiret(siret)) {
      res.status(400).json({ message: 'Numéro SIRET invalide' })
      return
    }
    if (siret && siret !== pro.siret) {
      const taken = await prisma.proProfile.findUnique({ where: { siret } })
      if (taken) {
        res.status(409).json({ message: 'Ce SIRET est déjà enregistré' })
        return
      }
    }
    data.siret = siret
    // Un nouveau numéro doit être revérifié par l'admin
    if (siret !== pro.siret) data.siretVerified = false
  }

  // Recalcule la position sur la carte si le lieu a changé (ou n'a jamais été calculé)
  const placeChanged = address !== pro.address || postalCode !== pro.postalCode || city !== pro.city
  let located: string | null = null

  if (placeChanged || pro.lat === null) {
    if (address) {
      const result = await geocode(`${address} ${postalCode ?? ''} ${city}`)
      if (!result) {
        res.status(400).json({ message: 'Adresse introuvable : vérifiez le numéro, la rue, le code postal et la ville' })
        return
      }
      data.lat = result.lat
      data.lng = result.lng
      located = result.label
    } else {
      // Sans adresse, la pro apparaît au centre de sa ville
      const result = await geocode(`${postalCode ?? ''} ${city}`)
      data.lat = result?.lat ?? null
      data.lng = result?.lng ?? null
      located = result?.label ?? null
    }
  }

  const updated = await prisma.proProfile.update({
    where: { id: pro.id },
    data,
  })
  res.json({ ...updated, located })
}

export async function uploadPhoto(req: AuthRequest, res: Response) {
  if (!req.file) {
    res.status(400).json({ message: 'Aucun fichier envoyé' })
    return
  }

  const pro = await prisma.proProfile.findUnique({ where: { userId: req.user!.userId } })
  if (!pro) {
    res.status(404).json({ message: 'Profil introuvable' })
    return
  }

  const photoUrl = await storePhoto(pro.id, req.file.buffer)
  if (!photoUrl) {
    res.status(400).json({ message: 'Format non accepté : choisissez une image JPG, PNG ou WebP' })
    return
  }
  await prisma.proProfile.update({ where: { id: pro.id }, data: { photoUrl } })
  await deletePhoto(pro.id, pro.photoUrl)
  res.json({ photoUrl })
}

const MAX_GALLERY_PHOTOS = 8

// Photos du travail de la pro, dans l'ordre d'affichage de sa fiche
export async function setGallery(req: AuthRequest, res: Response) {
  const parsed = z
    .array(z.string().regex(/^\/uploads\/[a-z0-9]+$/))
    .max(MAX_GALLERY_PHOTOS, `${MAX_GALLERY_PHOTOS} photos maximum`)
    .safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Données invalides' })
    return
  }
  const pro = await prisma.proProfile.findUnique({ where: { userId: req.user!.userId } })
  if (!pro) {
    res.status(404).json({ message: 'Profil introuvable' })
    return
  }

  const gallery = [...new Set(parsed.data)]
  const owned = await prisma.photo.count({
    where: { proId: pro.id, id: { in: gallery.map((url) => url.replace('/uploads/', '')) } },
  })
  if (owned !== gallery.length) {
    res.status(400).json({ message: 'Photo introuvable, envoyez-la de nouveau' })
    return
  }

  await prisma.proProfile.update({ where: { id: pro.id }, data: { gallery } })
  await Promise.all(pro.gallery.filter((url) => !gallery.includes(url)).map((url) => deletePhoto(pro.id, url)))
  res.json({ gallery })
}

export async function upsertServices(req: AuthRequest, res: Response) {
  const parsed = z.array(serviceSchema).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Données invalides', errors: parsed.error.flatten() })
    return
  }

  const pro = await prisma.proProfile.findUnique({ where: { userId: req.user!.userId } })
  if (!pro) {
    res.status(404).json({ message: 'Profil introuvable' })
    return
  }

  // Les prestations gardent leur identifiant : les rendez-vous pris y font référence
  const existing = await prisma.service.findMany({
    where: { proId: pro.id, isActive: true },
    select: { id: true, _count: { select: { appointments: true } } },
  })
  const existingIds = new Set(existing.map((s) => s.id))
  const keptIds = new Set(parsed.data.flatMap((s) => (s.id && existingIds.has(s.id) ? [s.id] : [])))
  const removed = existing.filter((s) => !keptIds.has(s.id))

  await prisma.$transaction([
    // Une prestation déjà réservée est seulement masquée, pour garder l'historique des rendez-vous
    prisma.service.updateMany({
      where: { id: { in: removed.filter((s) => s._count.appointments > 0).map((s) => s.id) } },
      data: { isActive: false },
    }),
    prisma.service.deleteMany({
      where: { id: { in: removed.filter((s) => s._count.appointments === 0).map((s) => s.id) } },
    }),
    ...parsed.data.map(({ id, ...data }) =>
      id && keptIds.has(id)
        ? prisma.service.update({ where: { id }, data })
        : prisma.service.create({ data: { ...data, proId: pro.id } })
    ),
  ])

  res.json(await prisma.service.findMany({ where: { proId: pro.id, isActive: true } }))
}

export async function setAvailabilities(req: AuthRequest, res: Response) {
  const parsed = availabilitySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Données invalides', errors: parsed.error.flatten() })
    return
  }
  const rangeError = availabilityError(parsed.data)
  if (rangeError) {
    res.status(400).json({ message: rangeError })
    return
  }

  const pro = await prisma.proProfile.findUnique({ where: { userId: req.user!.userId } })
  if (!pro) {
    res.status(404).json({ message: 'Profil introuvable' })
    return
  }

  await prisma.$transaction([
    prisma.availability.deleteMany({ where: { proId: pro.id } }),
    prisma.availability.createMany({
      data: parsed.data.map((a) => ({ ...a, proId: pro.id })),
    }),
  ])

  const availabilities = await prisma.availability.findMany({ where: { proId: pro.id } })
  res.json(availabilities)
}

export async function setUnavailablePeriods(req: AuthRequest, res: Response) {
  const schema = z.array(z.object({
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    reason: z.string().optional(),
  }))
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Données invalides', errors: parsed.error.flatten() })
    return
  }

  const pro = await prisma.proProfile.findUnique({ where: { userId: req.user!.userId } })
  if (!pro) { res.status(404).json({ message: 'Profil introuvable' }); return }

  await prisma.unavailableDate.deleteMany({ where: { proId: pro.id } })
  await prisma.unavailableDate.createMany({
    data: parsed.data.map((p) => ({
      proId: pro.id,
      startDate: new Date(p.startDate),
      endDate: new Date(p.endDate),
      reason: p.reason,
    })),
  })

  const periods = await prisma.unavailableDate.findMany({ where: { proId: pro.id } })
  res.json(periods)
}

const MAX_SESSIONS = 10
const MAX_BREAKS = 10
const MAX_SESSION_HOURS = 72
const wallTimeSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/)
  .refine((v) => !Number.isNaN(wallTime(v)))
const periodSchema = z.object({ startsAt: wallTimeSchema, endsAt: wallTimeSchema })
const sessionsSchema = z.array(periodSchema.extend({ breaks: z.array(periodSchema).max(MAX_BREAKS) })).max(MAX_SESSIONS)

const byStart = (a: { startsAt: string }, b: { startsAt: string }) => a.startsAt.localeCompare(b.startsAt)
const overlap = (sorted: { startsAt: string; endsAt: string }[]) =>
  sorted.some((p, i) => i > 0 && p.startsAt < sorted[i - 1].endsAt)

// Message d'erreur si une session ou ses pauses sont incohérentes, sinon null
function sessionsError(sessions: z.infer<typeof sessionsSchema>) {
  if (overlap(sessions)) return 'Deux sessions ne doivent pas se chevaucher'
  for (const s of sessions) {
    if (s.startsAt >= s.endsAt) return 'La session doit finir après son début'
    if (wallTime(s.endsAt) - wallTime(s.startsAt) > MAX_SESSION_HOURS * 3_600_000) return `${MAX_SESSION_HOURS} heures maximum par session`
    if (s.endsAt.slice(0, 10) > addDays(parisNow().slice(0, 10), 31)) return 'Une session se prévoit jusqu\'à 1 mois à l\'avance'
    if (s.breaks.some((b) => b.startsAt >= b.endsAt)) return 'Chaque pause doit finir après son début'
    if (s.breaks.some((b) => b.startsAt < s.startsAt || b.endsAt > s.endsAt)) return 'Les pauses doivent être pendant la session'
    if (overlap(s.breaks)) return 'Deux pauses ne doivent pas se chevaucher'
  }
  return null
}

// Remplace toutes les sessions de la pro (celles déjà terminées sont oubliées)
export async function setSessions(req: AuthRequest, res: Response) {
  const parsed = sessionsSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Sessions invalides', errors: parsed.error.flatten() })
    return
  }
  const sessions = parsed.data
    .filter((s) => s.endsAt > parisNow())
    .map((s) => ({ ...s, breaks: [...s.breaks].sort(byStart) }))
    .sort(byStart)
  const error = sessionsError(sessions)
  if (error) {
    res.status(400).json({ message: error })
    return
  }

  const pro = await prisma.proProfile.findUnique({ where: { userId: req.user!.userId } })
  if (!pro) { res.status(404).json({ message: 'Profil introuvable' }); return }

  await prisma.$transaction([
    prisma.session.deleteMany({ where: { proId: pro.id } }),
    prisma.session.createMany({ data: sessions.map((s) => ({ ...s, proId: pro.id })) }),
  ])
  res.json(await prisma.session.findMany({ where: { proId: pro.id }, orderBy: { startsAt: 'asc' } }))
}

export async function getAvailableSlots(req: Request, res: Response) {
  const { date } = req.query
  if (!date) {
    res.status(400).json({ message: 'Date requise' })
    return
  }

  const pro = await prisma.proProfile.findUnique({
    where: { id: req.params.id },
    include: { availabilities: true, services: { where: { isActive: true } }, unavailableDates: true, sessions: true },
  })
  if (!pro) {
    res.status(404).json({ message: 'Professionnel introuvable' })
    return
  }

  // Hors de la période réservable (passé ou plus d'un mois) : aucun créneau
  const day = String(date)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !isWithinBookingHorizon(day)) {
    res.json([])
    return
  }

  // Durée de la prestation choisie (30 min par défaut) : un créneau doit tenir avant la fin de la plage
  const service = req.query.serviceId ? pro.services.find((s) => s.id === req.query.serviceId) : undefined
  res.json(await proSlots(pro, day, service?.durationMinutes ?? 30))
}

// Créneaux d'une pro pour un jour, en tenant compte des rendez-vous déjà pris
export async function proSlots(
  pro: { id: string } & Pick<Parameters<typeof bookableSlots>[0], 'availabilities' | 'sessions'> & {
    unavailableDates: { startDate: Date; endDate: Date }[]
  },
  day: string,
  duration: number,
  db: Pick<typeof prisma, 'appointment'> = prisma
) {
  const appointments = await db.appointment.findMany({
    where: {
      proId: pro.id,
      // Avec la veille et le lendemain : un rendez-vous de nuit déborde sur le jour d'à côté
      date: { gte: new Date(addDays(day, -1)), lte: new Date(addDays(day, 1)) },
      status: { not: 'CANCELLED' },
    },
    select: { date: true, startTime: true, endTime: true },
  })
  return bookableSlots({
    day, duration, appointments,
    availabilities: pro.availabilities, absences: pro.unavailableDates, sessions: pro.sessions,
  })
}
