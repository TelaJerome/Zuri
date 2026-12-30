import { useState } from 'react'
import {
  addDays, addMonths, endOfMonth, format, isAfter, isBefore, isSameDay, isSameMonth,
  startOfDay, startOfMonth, startOfWeek, endOfWeek,
} from 'date-fns'
import { fr } from 'date-fns/locale'
import { parisNow, sessionOn } from '../../lib/sessions'
import { Availability, ProSession, UnavailablePeriod } from '../../types'

// Les clientes peuvent réserver d'aujourd'hui jusqu'à 1 mois à l'avance (même limite côté serveur)
export const BOOKING_HORIZON_MONTHS = 1

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

interface Props {
  selected: Date | null
  onSelect: (date: Date) => void
  availabilities: Pick<Availability, 'dayOfWeek' | 'endTime'>[]
  unavailableDates?: Pick<UnavailablePeriod, 'startDate' | 'endDate'>[]
  sessions?: ProSession[]
}

export default function BookingCalendar({ selected, onSelect, availabilities, unavailableDates = [], sessions = [] }: Props) {
  const today = startOfDay(new Date())
  const lastDay = addMonths(today, BOOKING_HORIZON_MONTHS)

  // Aujourd'hui ne compte que si la journée de la pro n'est pas finie
  const worksOn = (date: Date) =>
    availabilities.some((a) => a.dayOfWeek === date.getDay() && `${format(date, 'yyyy-MM-dd')}T${a.endTime}` > parisNow())
  const isOff = (date: Date) => {
    const key = format(date, 'yyyy-MM-dd')
    return unavailableDates.some((p) => key >= p.startDate.slice(0, 10) && key <= p.endDate.slice(0, 10))
  }
  const isBookable = (date: Date) =>
    !isBefore(date, today) && !isAfter(date, lastDay) &&
    (sessionOn(sessions, format(date, 'yyyy-MM-dd')) || (worksOn(date) && !isOff(date)))

  // Ouvert sur le mois du jour choisi, sinon du premier jour possible (fin décembre, ce peut être janvier)
  const [month, setMonth] = useState(() => {
    if (selected && !isBefore(selected, today)) return startOfMonth(selected)
    for (let d = today; !isAfter(d, lastDay); d = addDays(d, 1)) if (isBookable(d)) return startOfMonth(d)
    return startOfMonth(today)
  })

  // Grille du lundi au dimanche couvrant tout le mois affiché
  const days: Date[] = []
  for (let d = startOfWeek(month, { weekStartsOn: 1 }); !isAfter(d, endOfWeek(endOfMonth(month), { weekStartsOn: 1 })); d = addDays(d, 1)) {
    days.push(d)
  }

  const canGoBack = isAfter(month, startOfMonth(today))
  const canGoForward = isBefore(endOfMonth(month), lastDay)

  return (
    <div className="rounded-xl border border-line p-3">
      <div className="flex items-center justify-between mb-2">
        <button
          type="button"
          onClick={() => setMonth((m) => addMonths(m, -1))}
          disabled={!canGoBack}
          aria-label="Mois précédent"
          className="w-8 h-8 rounded-lg hover:bg-fog disabled:opacity-30 disabled:hover:bg-transparent"
        >
          ‹
        </button>
        <span className="text-sm font-medium capitalize">{format(month, 'MMMM yyyy', { locale: fr })}</span>
        <button
          type="button"
          onClick={() => setMonth((m) => addMonths(m, 1))}
          disabled={!canGoForward}
          aria-label="Mois suivant"
          className="w-8 h-8 rounded-lg hover:bg-fog disabled:opacity-30 disabled:hover:bg-transparent"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="text-[11px] text-soft py-1">{d}</span>
        ))}
        {days.map((date) => {
          if (!isSameMonth(date, month)) return <span key={date.toISOString()} />
          const bookable = isBookable(date)
          const isSelected = !!selected && isSameDay(date, selected)
          return (
            <button
              key={date.toISOString()}
              type="button"
              disabled={!bookable}
              onClick={() => onSelect(date)}
              aria-label={format(date, 'EEEE d MMMM', { locale: fr })}
              aria-pressed={isSelected}
              className={`h-9 rounded-lg text-sm transition-colors ${
                isSelected
                  ? 'bg-anthracite text-white font-medium'
                  : bookable
                  ? 'hover:bg-cream border border-line font-medium'
                  : 'text-anthracite/25 cursor-not-allowed'
              }`}
            >
              {format(date, 'd')}
            </button>
          )
        })}
      </div>

      <p className="text-[11px] text-soft mt-2">
        Réservation possible jusqu'au {format(lastDay, 'd MMMM', { locale: fr })}. Les jours grisés sont indisponibles.
      </p>
    </div>
  )
}
