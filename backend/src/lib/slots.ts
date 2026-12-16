// Calcul des créneaux, partagé par le calendrier de réservation et la liste des pros

export function toMinutes(time: string) {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

interface Range { startTime: string; endTime: string }

// Créneaux toutes les 30 min dans chaque plage du jour : la prestation doit tenir
// avant la fin de la plage, et un créneau est pris s'il chevauche un rendez-vous
export function daySlots(ranges: Range[], appointments: Range[], duration: number) {
  const booked = appointments.map((a) => [toMinutes(a.startTime), toMinutes(a.endTime)])
  const slots: { time: string; available: boolean }[] = []
  for (const range of [...ranges].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))) {
    const rangeEnd = toMinutes(range.endTime)
    for (let current = toMinutes(range.startTime); current + duration <= rangeEnd; current += 30) {
      const time = `${String(Math.floor(current / 60)).padStart(2, '0')}:${String(current % 60).padStart(2, '0')}`
      slots.push({ time, available: !booked.some(([s, e]) => current < e && current + duration > s) })
    }
  }
  return slots
}

// Les dates sont enregistrées à minuit UTC ; une absence inclut son dernier jour
export function isAbsent(date: Date, periods: { startDate: Date; endDate: Date }[]) {
  return periods.some((p) => date >= p.startDate && date <= p.endDate)
}
