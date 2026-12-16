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
import { daySlots, isAbsent, toMinutes } from '../lib/slots'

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
export function isWithinBookingHorizon(date: string, now = new Date()) {
  const today = now.toISOString().slice(0, 10)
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

// Jours affichés dans la liste des pros (à partir de demain, comme le calendrier)
const PREVIEW_DAYS = 3

export async function listPros(req: Request, res: Response) {
  const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
  const search = text(req.query.search)
  const city = text(req.query.city)
  const specialty = text(req.query.specialty)
  if (specialty && !(specialty in Specialty)) { res.json([]); return }

  const days = Array.from({ length: PREVIEW_DAYS }, (_, i) => {
    const day = new Date()
    day.setUTCHours(0, 0, 0, 0)
    day.setUTCDate(day.getUTCDate() + i + 1)
    return day
  })
  const afterLastDay = new Date(days[PREVIEW_DAYS - 1])
  afterLastDay.setUTCDate(afterLastDay.getUTCDate() + 1)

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
      appointments: {
        where: { date: { gte: days[0], lt: afterLastDay }, status: { not: 'CANCELLED' } },
        select: { date: true, startTime: true, endTime: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  // Seul le résumé matin / après-midi est envoyé, pas les rendez-vous ni les absences
  res.json(
    pros.map(({ services, availabilities, unavailableDates, appointments, ...pro }) => {
      const duration = services.length ? Math.min(...services.map((s) => s.durationMinutes)) : 30
      return {
        ...pro,
        services: services.slice(0, 1),
        nextDays: days.map((day) => {
          const slots =
            services.length === 0 || isAbsent(day, unavailableDates)
              ? []
              : daySlots(
                  availabilities.filter((a) => a.dayOfWeek === day.getUTCDay()),
                  appointments.filter((a) => a.date >= day && a.date.getTime() < day.getTime() + 86_400_000),
                  duration
                ).filter((s) => s.available)
          return {
            date: day.toISOString().slice(0, 10),
            morning: slots.some((s) => s.time < '12:00'),
            afternoon: slots.some((s) => s.time >= '12:00'),
          }
        }),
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

export async function getAvailableSlots(req: Request, res: Response) {
  const { date } = req.query
  if (!date) {
    res.status(400).json({ message: 'Date requise' })
    return
  }

  const pro = await prisma.proProfile.findUnique({
    where: { id: req.params.id },
    include: { availabilities: true, services: { where: { isActive: true } }, unavailableDates: true },
  })
  if (!pro) {
    res.status(404).json({ message: 'Professionnel introuvable' })
    return
  }

  const dateObj = new Date(date as string)

  // Hors de la période réservable (passé ou plus d'un mois) : aucun créneau
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date as string) || !isWithinBookingHorizon(date as string)) {
    res.json([])
    return
  }

  if (isAbsent(dateObj, pro.unavailableDates)) { res.json([]); return }

  // « AAAA-MM-JJ » est lu à minuit UTC : getUTCDay donne le bon jour (0 = dimanche, comme l'espace pro)
  const dayOfWeek = dateObj.getUTCDay()
  const dayAvailability = pro.availabilities.filter((a) => a.dayOfWeek === dayOfWeek)
  if (dayAvailability.length === 0) {
    res.json([])
    return
  }

  // Durée de la prestation choisie (30 min par défaut) : un créneau doit tenir avant la fin de la plage
  const service = req.query.serviceId
    ? pro.services.find((s) => s.id === req.query.serviceId)
    : undefined
  const duration = service?.durationMinutes ?? 30

  // Récupère les RDV déjà réservés pour ce jour
  const start = new Date(dateObj)
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 1)

  const existingAppointments = await prisma.appointment.findMany({
    where: {
      proId: req.params.id,
      date: { gte: start, lt: end },
      status: { not: 'CANCELLED' },
    },
    select: { startTime: true, endTime: true },
  })

  res.json(daySlots(dayAvailability, existingAppointments, duration))
}
