import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { ProProfile } from '../../types'
import { LABELS } from '../ui/SpecialtyBadge'
import ProPhoto from './ProPhoto'
import { formatPrice } from '../../lib/format'

const PERIODS = [['Matin', 'morning'], ['Après-midi', 'afternoon'], ['Soir, nuit', 'night']] as const

// Une pro dans les résultats, avec ses disponibilités des prochains jours
export default function ProRow({ pro }: { pro: ProProfile }) {
  const url = `/professionnelles/${pro.id}`
  const minPrice = pro.services?.[0]?.price
  return (
    <article className="grid sm:grid-cols-[200px_1fr] xl:grid-cols-[280px_1fr] gap-4 sm:gap-6 p-5 md:p-6 border-b border-line">
      <Link to={url} tabIndex={-1} aria-hidden="true" className="aspect-[16/9] sm:aspect-[4/3] rounded-xl overflow-hidden self-start">
        <ProPhoto pro={pro} />
      </Link>
      <div className="min-w-0">
        <h2 className="text-xl font-medium"><Link to={url} className="hover:text-gold transition-colors">{pro.name}</Link></h2>
        <p className="text-soft text-[15px]">{pro.specialties.map((s) => LABELS[s]).join(', ')}</p>
        <p className="text-soft text-[15px]">{pro.address ? `${pro.address}, ${pro.postalCode ?? ''} ${pro.city}` : pro.city}</p>
        {minPrice && <p className="text-soft text-[15px]">À partir de {formatPrice(minPrice)}</p>}

        {pro.nextDays && (
          <div className="grid grid-cols-[5.25rem_repeat(3,minmax(0,5rem))] gap-2 items-center my-4 text-sm">
            {/* La ligne du soir et de la nuit ne sert qu'aux pros qui ouvrent à ces heures */}
            {PERIODS.filter(([, period]) => period !== 'night' || pro.nextDays!.some((d) => d.night)).map(([label, period]) => (
              <div key={period} className="contents">
                <span className="text-soft">{label}</span>
                {pro.nextDays!.map((day) => {
                  const date = format(new Date(`${day.date}T12:00:00`), 'EEE d', { locale: fr })
                  return day[period] ? (
                    <Link key={day.date} to={`${url}?date=${day.date}`} aria-label={`${pro.name}, ${date}, ${label.toLowerCase()}`} className="slot">{date}</Link>
                  ) : (
                    <span key={day.date} className="slot-off"><span className="sr-only">Indisponible : </span>{date}</span>
                  )
                })}
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to={url} className="link text-sm">Plus d'informations</Link>
          <Link to={url} className="btn-primary">Prendre rendez-vous</Link>
        </div>
      </div>
    </article>
  )
}
