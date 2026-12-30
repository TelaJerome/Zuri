import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { Period, ProSession } from '../types'

// Heures de Paris au format « AAAA-MM-JJTHH:mm », comparables entre elles comme du texte
export const parisNow = () => new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Paris' }).slice(0, 16).replace(' ', 'T')

export const dayOf = (dateTime: string) => dateTime.slice(0, 10)
export const timeOf = (dateTime: string) => dateTime.slice(11, 16)

// « jeu. 31 déc. »
export const shortDay = (day: string) => format(new Date(`${day}T12:00:00`), 'EEE d MMM', { locale: fr })

// Moments où la pro reçoit : la session sans ses pauses
export function openPeriods(session: Pick<ProSession, 'startsAt' | 'endsAt' | 'breaks'>): Period[] {
  const open: Period[] = []
  let from = session.startsAt
  for (const pause of [...session.breaks].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
    if (pause.startsAt > from) open.push({ startsAt: from, endsAt: pause.startsAt })
    if (pause.endsAt > from) from = pause.endsAt
  }
  if (session.endsAt > from) open.push({ startsAt: from, endsAt: session.endsAt })
  return open
}

// « jeu. 31 déc. 23:00 - ven. 1 janv. 04:00 », ou « jeu. 31 déc. 14:00 - 20:00 » dans la même journée
export function periodLabel({ startsAt, endsAt }: Period) {
  const end = dayOf(endsAt) === dayOf(startsAt) ? timeOf(endsAt) : `${shortDay(dayOf(endsAt))} ${timeOf(endsAt)}`
  return `${shortDay(dayOf(startsAt))} ${timeOf(startsAt)} - ${end}`
}

// Une session a-t-elle encore des heures ouvertes ce jour-là ?
export const sessionOn = (sessions: ProSession[], day: string, now = parisNow()) =>
  sessions.some((s) => openPeriods(s).some((p) => p.startsAt < `${day}T24:00` && p.endsAt > `${day}T00:00` && p.endsAt > now))
