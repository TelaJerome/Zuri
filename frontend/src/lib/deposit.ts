import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { ProProfile } from '../types'

// Même calcul que le serveur (backend/src/lib/deposit.ts), pour l'annoncer avant la réservation
export function depositFor(pro: ProProfile, price: number) {
  if (!pro.depositEnabled || !pro.depositValue) return null
  const amount = pro.depositPercent ? (price * pro.depositValue) / 100 : pro.depositValue
  return Math.round(Math.min(amount, price) * 100) / 100 || null
}

// « vendredi 18 décembre à 14:30 »
export const formatDeadline = (date: string) => format(new Date(date), "EEEE d MMMM 'à' HH:mm", { locale: fr })
