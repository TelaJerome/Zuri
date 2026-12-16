import { z } from 'zod'
import { cleanHandle } from '../utils/social'

// Acompte demandé par une pro : la cliente le paie directement à la pro, par PayPal.
// Zuri ne touche jamais l'argent et ne sait pas si le paiement a été fait.

export const DEPOSIT_HOURS = [12, 24, 48, 72]

export const depositSchema = z
  .object({
    enabled: z.boolean(),
    // Pseudo ou lien PayPal.me
    paypalMe: z
      .string()
      .transform((v) => cleanHandle(v, /^(https?:\/\/)?(www\.)?(paypal\.me\/|paypal\.com\/([a-z]{2}\/)?paypalme\/)/i))
      .refine((v) => v === '' || /^[A-Za-z0-9]{1,20}$/.test(v), 'Lien PayPal.me invalide : il ressemble à paypal.me/votrenom'),
    value: z.number().positive('Indiquez le montant de l\'acompte').max(10_000).nullable(),
    percent: z.boolean(),
    hours: z.number().refine((h) => DEPOSIT_HOURS.includes(h), 'Délai invalide'),
    terms: z.string().trim().max(500, 'Conditions d\'annulation : 500 caractères maximum'),
  })
  .refine((d) => !d.enabled || d.paypalMe, 'Ajoutez votre lien PayPal.me pour demander un acompte')
  .refine((d) => !d.enabled || d.value, 'Indiquez le montant de l\'acompte')
  .refine((d) => !d.percent || !d.value || d.value <= 100, 'L\'acompte ne peut pas dépasser 100 %')

// Montant pour une prestation, jamais plus que son prix ; null si la pro n'en demande pas
export function depositAmount(
  pro: { depositEnabled: boolean; paypalMe: string | null; depositValue: number | null; depositPercent: boolean },
  price: number
) {
  if (!pro.depositEnabled || !pro.paypalMe || !pro.depositValue) return null
  const amount = pro.depositPercent ? (price * pro.depositValue) / 100 : pro.depositValue
  return Math.round(Math.min(amount, price) * 100) / 100 || null
}

// Les heures des rendez-vous sont celles de Paris ; le serveur tourne en UTC
function parisToDate(date: string, time: string) {
  const asUtc = new Date(`${date}T${time}:00Z`)
  const shown = new Date(`${asUtc.toLocaleString('sv-SE', { timeZone: 'Europe/Paris' }).replace(' ', 'T')}Z`)
  return new Date(asUtc.getTime() - (shown.getTime() - asUtc.getTime()))
}

// Date limite de paiement, au plus tard à l'heure du rendez-vous
export function depositDueAt(hours: number, date: string, startTime: string, now = new Date()) {
  return new Date(Math.min(now.getTime() + hours * 3_600_000, parisToDate(date, startTime).getTime()))
}

// Lien de paiement avec le montant déjà rempli, tant que le rendez-vous attend l'acompte
export function depositUrl(appointment: { status: string; depositAmount: number | null }, paypalMe: string | null) {
  if (appointment.status !== 'PENDING' || !appointment.depositAmount || !paypalMe) return null
  const amount = Number.isInteger(appointment.depositAmount)
    ? appointment.depositAmount
    : appointment.depositAmount.toFixed(2)
  return `https://www.paypal.com/paypalme/${paypalMe}/${amount}EUR`
}

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

// Message envoyé dans la messagerie de la cliente, au nom de la pro
export function depositMessage(
  appointment: { date: Date; startTime: string; depositAmount: number; depositDueAt: Date; depositTerms: string | null },
  serviceName: string
) {
  const day = appointment.date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  const due = appointment.depositDueAt.toLocaleString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris',
  })
  return [
    `Bonjour, merci pour votre réservation (${serviceName}, ${day} à ${appointment.startTime}).`,
    `Pensez à payer l'acompte de ${euros.format(appointment.depositAmount)} par PayPal avant le ${due}, sinon votre rendez-vous risque d'être annulé. Le bouton de paiement est dans « Mes rendez-vous ».`,
    ...(appointment.depositTerms ? [`Conditions d'annulation : ${appointment.depositTerms}`] : []),
    '(Message automatique)',
  ].join('\n\n')
}
