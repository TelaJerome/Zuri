// Calcul des créneaux, partagé par le calendrier de réservation, la réservation et la liste des pros.
// Toutes les heures sont celles de Paris, comparées comme si c'était de l'UTC (pas de décalage à gérer).

const DAY = 86_400_000
const STEP = 30 * 60_000

export function toMinutes(time: string) {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

// « AAAA-MM-JJTHH:mm » → millisecondes
export const wallTime = (dateTime: string) => Date.parse(`${dateTime}:00Z`)

// L'heure qu'il est à Paris, « AAAA-MM-JJTHH:mm »
export const parisNow = (now = new Date()) =>
  now.toLocaleString('sv-SE', { timeZone: 'Europe/Paris' }).slice(0, 16).replace(' ', 'T')

export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10)

export interface Period { startsAt: string; endsAt: string }
// Ouverture exceptionnelle, qui peut passer minuit, avec ses pauses
export interface SessionLike extends Period { breaks: unknown }
type Span = [number, number]

const span = (p: Period): Span => [wallTime(p.startsAt), wallTime(p.endsAt)]

// Un rendez-vous de 23:30 à 01:00 finit le lendemain
export function appointmentSpan(a: { date: Date; startTime: string; endTime: string }): Span {
  const day = a.date.toISOString().slice(0, 10)
  const start = wallTime(`${day}T${a.startTime}`)
  const end = wallTime(`${day}T${a.endTime}`)
  return [start, end <= start ? end + DAY : end]
}

// Ce qui reste des plages une fois les coupures retirées
function subtract(spans: Span[], cuts: Span[]) {
  return cuts.reduce<Span[]>(
    (rest, [from, to]) =>
      rest.flatMap(([s, e]): Span[] =>
        to <= s || from >= e ? [[s, e]] : [[s, from] as Span, [to, e] as Span].filter(([a, b]) => a < b)
      ),
    spans
  )
}

// Créneaux qui commencent ce jour-là, toutes les 30 min : la prestation doit tenir avant la pause
// ou la fin de la plage (même après minuit), et un créneau est pris s'il chevauche un rendez-vous.
export function bookableSlots({ day, availabilities, absences, sessions, appointments, duration, now = parisNow() }: {
  day: string
  availabilities: { dayOfWeek: number; startTime: string; endTime: string }[]
  absences: { startDate: Date; endDate: Date }[]
  sessions: SessionLike[]
  appointments: { date: Date; startTime: string; endTime: string }[]
  duration: number
  now?: string
}) {
  const date = new Date(`${day}T00:00:00Z`)
  const dayStart = date.getTime()
  // Les horaires habituels se réservent à partir du lendemain ; une session, tout de suite
  const weekly: Span[] =
    day > now.slice(0, 10) && !isAbsent(date, absences)
      ? availabilities
          .filter((a) => a.dayOfWeek === date.getUTCDay())
          .map((a) => span({ startsAt: `${day}T${a.startTime}`, endsAt: `${day}T${a.endTime}` }))
      : []
  // Pendant une session, ses heures et ses pauses remplacent les horaires habituels
  const open = [
    ...subtract(weekly, sessions.map(span)),
    ...sessions.flatMap((s) => subtract([span(s)], (s.breaks as Period[]).map(span))),
  ]
  const booked = appointments.map(appointmentSpan)
  const length = duration * 60_000
  const slots = new Map<number, boolean>()
  for (const [start, end] of open) {
    for (let t = start; t + length <= end; t += STEP) {
      if (t < dayStart || t >= dayStart + DAY || t <= wallTime(now)) continue
      slots.set(t, !booked.some(([s, e]) => t < e && t + length > s))
    }
  }
  return [...slots]
    .sort(([a], [b]) => a - b)
    .map(([t, available]) => ({ time: new Date(t).toISOString().slice(11, 16), available }))
}

// Les dates sont enregistrées à minuit UTC ; une absence inclut son dernier jour
export function isAbsent(date: Date, periods: { startDate: Date; endDate: Date }[]) {
  return periods.some((p) => date >= p.startDate && date <= p.endDate)
}
