import { useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import api, { DEMO_MODE } from '../lib/api'
import { Availability, ProProfile as ProProfileType, ProSession, Service } from '../types'
import { openPeriods, parisNow, periodLabel } from '../lib/sessions'
import { LABELS } from '../components/ui/SpecialtyBadge'
import Gallery from '../components/pro/Gallery'
import ProSocials from '../components/pro/ProSocials'
import BookingPanel from '../components/booking/BookingPanel'
import ProductCard from '../components/shop/ProductCard'
import ContactProCard from '../components/booking/ContactProCard'
import { formatPrice } from '../lib/format'

const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
const WEEK = [1, 2, 3, 4, 5, 6, 0]

function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (!h) return `${m} min`
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

export default function ProProfilePage() {
  const { id } = useParams<{ id: string }>()
  const [params] = useSearchParams()
  const [pro, setPro] = useState<ProProfileType | null>(null)
  const [loading, setLoading] = useState(true)
  const [service, setService] = useState<Service | null>(null)
  const booking = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setLoading(true)
    setService(null)
    api.get<ProProfileType>(`/pros/${id}`)
      .then(({ data }) => { setPro(data); setLoading(false) })
      .catch(() => {
        if (!DEMO_MODE) { setPro(null); setLoading(false); return }
        import('../lib/mockData').then(({ MOCK_PROS }) => {
          setPro(MOCK_PROS.find(p => p.id === id) || null)
          setLoading(false)
        })
      })
  }, [id])

  function choose(s: Service) {
    setService(s)
    // Sur téléphone, le calendrier est sous la liste des prestations
    if (window.innerWidth < 1024) {
      requestAnimationFrame(() => booking.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    }
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-5 md:px-6 py-10 animate-pulse">
        <div className="h-8 bg-fog rounded w-1/3 mb-3" />
        <div className="h-4 bg-fog rounded w-1/4 mb-6" />
        <div className="h-72 bg-fog rounded-2xl" />
      </div>
    )
  }

  if (!pro) return <div className="text-center py-24 text-soft">Cette fiche est introuvable.</div>

  const photos = [pro.photoUrl, ...(pro.gallery || [])].filter((url): url is string => !!url)
  const place = pro.address ? `${pro.address}, ${pro.postalCode ?? ''} ${pro.city}` : pro.city

  return (
    <div className="bg-fog">
      <div className="max-w-6xl mx-auto px-5 md:px-6 py-8 pb-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-semibold">{pro.name}</h1>
            <p className="text-soft mt-1">{pro.specialties.map((s) => LABELS[s]).join(', ')}</p>
            <p className="text-soft">
              {place}
              {pro.address && pro.lat && pro.lng && (
                <a
                  href={`https://www.openstreetmap.org/directions?to=${pro.lat}%2C${pro.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gold underline ml-2"
                >
                  Itinéraire
                </a>
              )}
            </p>
            <ProSocials pro={pro} />
          </div>
          <a href="#prestations" className="btn-primary">Prendre rendez-vous</a>
        </div>

        <Gallery photos={photos} name={pro.name} />

        <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-8 items-start mt-10">
          <div className="space-y-10 min-w-0">
            <section id="prestations" className="scroll-mt-24">
              <h2 className="text-2xl mb-4">Choisissez votre prestation</h2>
              {pro.services && pro.services.length > 0 ? (
                <div className="bg-white rounded-2xl px-4 md:px-6 divide-y divide-line">
                  {pro.services.map((s) => {
                    const chosen = service?.id === s.id
                    return (
                      <div key={s.id} className="py-4 flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-3">
                        {s.photoUrl && <img src={s.photoUrl} alt="" loading="lazy" className="w-16 h-16 rounded-xl object-cover" />}
                        <div className={`min-w-0 ${s.photoUrl ? 'basis-[60%] sm:basis-0 flex-1' : 'basis-full sm:basis-0 sm:flex-1'}`}>
                          <p className="font-medium">{s.name}</p>
                          {s.description && <p className="text-sm text-soft mt-0.5">{s.description}</p>}
                        </div>
                        <p className="whitespace-nowrap tabular-nums flex-1 sm:flex-none">
                          <span className="text-soft mr-3">{formatDuration(s.durationMinutes)}</span>
                          <span className="font-semibold">{formatPrice(s.price)}</span>
                        </p>
                        <button onClick={() => choose(s)} aria-pressed={chosen} aria-label={`${chosen ? 'Choisie' : 'Choisir'} : ${s.name}`} className={`${chosen ? 'btn-primary' : 'btn-mute'} min-w-[6rem]`}>
                          {chosen ? 'Choisie' : 'Choisir'}
                        </button>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="bg-white rounded-2xl p-6 text-soft">{pro.name} n'a pas encore ajouté ses prestations.</p>
              )}
            </section>

            {pro.bio && (
              <section>
                <h2 className="text-2xl mb-4">À propos</h2>
                <p className="bg-white rounded-2xl p-6 whitespace-pre-line">{pro.bio}</p>
              </section>
            )}

            {pro.products && pro.products.length > 0 && (
              <section>
                <h2 className="text-2xl mb-4">Ses produits</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {pro.products.map((p) => <ProductCard key={p.id} product={p} />)}
                </div>
              </section>
            )}
          </div>

          <div className="space-y-5">
            <div ref={booking} className="scroll-mt-20">
              <BookingPanel key={pro.id} pro={pro} service={service} initialDate={params.get('date')} />
            </div>
            <SpecialSessions sessions={pro.sessions || []} />
            <OpeningHours availabilities={pro.availabilities || []} />
            <ContactProCard pro={pro} />
          </div>
        </div>
      </div>
    </div>
  )
}

function SpecialSessions({ sessions }: { sessions: ProSession[] }) {
  const now = parisNow()
  const periods = sessions.flatMap(openPeriods).filter((p) => p.endsAt > now)
  if (periods.length === 0) return null
  return (
    <section className="bg-white rounded-2xl p-6">
      <h2 className="text-lg font-semibold mb-2">Ouverture exceptionnelle</h2>
      <ul className="text-[15px] space-y-1.5">
        {periods.map((p) => <li key={p.startsAt} className="first-letter:uppercase">{periodLabel(p)}</li>)}
      </ul>
    </section>
  )
}

function OpeningHours({ availabilities }: { availabilities: Availability[] }) {
  if (availabilities.length === 0) return null
  const today = new Date().getDay()
  return (
    <section className="bg-white rounded-2xl p-6">
      <h2 className="text-lg font-semibold mb-2">Horaires</h2>
      <dl className="divide-y divide-line text-[15px]">
        {WEEK.map((day) => {
          const ranges = availabilities
            .filter((a) => a.dayOfWeek === day)
            .sort((a, b) => a.startTime.localeCompare(b.startTime))
          return (
            <div key={day} className={`flex justify-between gap-4 py-2.5 ${day === today ? 'font-semibold' : ''}`}>
              <dt>{DAYS[day]}</dt>
              <dd className={`text-right tabular-nums ${ranges.length ? '' : 'text-soft font-normal'}`}>
                {ranges.length ? ranges.map((r) => <span key={r.startTime} className="block">{r.startTime} - {r.endTime}</span>) : 'Fermé'}
              </dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}
