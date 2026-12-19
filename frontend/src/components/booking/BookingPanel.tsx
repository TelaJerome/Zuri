import { useEffect, useRef, useState } from 'react'
import { format, isValid } from 'date-fns'
import { fr } from 'date-fns/locale'
import { Appointment, ProProfile, Service, TimeSlot } from '../../types'
import { useAuthStore } from '../../lib/store'
import api, { DEMO_MODE } from '../../lib/api'
import { isDemoPro } from '../../lib/demoPros'
import { useNavigate } from 'react-router-dom'
import BookingCalendar from './BookingCalendar'
import DepositNotice from './DepositNotice'
import { formatPrice } from '../../lib/format'
import { depositFor } from '../../lib/deposit'
import { TEST_MODE } from '../../lib/testMode'

interface Props {
  pro: ProProfile
  // Prestation choisie dans la liste de la fiche
  service: Service | null
  // Jour cliqué dans les résultats de recherche (AAAA-MM-JJ)
  initialDate?: string | null
}

function generateMockSlots(date: Date, availabilities: { dayOfWeek: number; startTime: string; endTime: string }[]): { time: string; available: boolean }[] {
  const dayOfWeek = date.getDay() // 0=Dim, 1=Lun, ..., 6=Sam
  // Une ou deux plages par jour (pause entre les deux)
  const ranges = availabilities
    .filter(a => a.dayOfWeek === dayOfWeek)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
  const slots: { time: string; available: boolean }[] = []
  for (const avail of ranges) {
    const [startH, startM] = avail.startTime.split(':').map(Number)
    const [endH, endM] = avail.endTime.split(':').map(Number)
    let current = startH * 60 + startM
    const endMinutes = endH * 60 + endM
    while (current < endMinutes) {
      const h = Math.floor(current / 60)
      const m = current % 60
      slots.push({ time: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`, available: true })
      current += 30
    }
  }
  return slots
}

export default function BookingPanel({ pro, service, initialDate }: Props) {
  const { user } = useAuthStore()
  const navigate = useNavigate()

  const [selectedDate, setSelectedDate] = useState<Date | null>(() => {
    const date = new Date(`${initialDate}T00:00:00`)
    return isValid(date) ? date : null
  })
  const [slots, setSlots] = useState<TimeSlot[]>([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [guest, setGuest] = useState({ name: '', email: user?.email ?? '', phone: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [booked, setBooked] = useState<Appointment | null>(null)
  const confirmation = useRef<HTMLDivElement>(null)

  // Seule une cliente connectée réserve avec son compte ; les autres donnent leurs coordonnées
  const isClient = user?.role === 'CLIENT'

  // Le formulaire, plus long, disparaît : sans ça, la confirmation se retrouve au-dessus de l'écran
  useEffect(() => { if (booked) confirmation.current?.scrollIntoView({ block: 'start' }) }, [booked])

  // Choisir une autre prestation commence une nouvelle réservation
  useEffect(() => { setBooked(null); setError('') }, [service])

  // Les créneaux dépendent de la durée de la prestation (elle doit tenir avant une pause ou la fin de journée)
  useEffect(() => {
    if (!service || !selectedDate) return
    let ignore = false
    setSelectedSlot(null)
    setSlotsLoading(true)
    if (isDemoPro(pro.id)) {
      setSlots(generateMockSlots(selectedDate, pro.availabilities || []))
      setSlotsLoading(false)
      return
    }
    api.get<TimeSlot[]>(`/pros/${pro.id}/slots?date=${format(selectedDate, 'yyyy-MM-dd')}&serviceId=${service.id}`)
      .then(({ data }) => { if (!ignore) setSlots(data) })
      .catch(() => {
        if (ignore) return
        if (!DEMO_MODE) { setSlots([]); return }
        // Sans serveur (démo) : vérifie les indisponibilités puis génère les créneaux
        const ts = selectedDate.getTime()
        const blocked = (pro.unavailableDates || []).some(p => ts >= new Date(p.startDate).getTime() && ts <= new Date(p.endDate).getTime())
        setSlots(blocked ? [] : generateMockSlots(selectedDate, pro.availabilities || []))
      })
      .finally(() => { if (!ignore) setSlotsLoading(false) })
    return () => { ignore = true }
  }, [service, selectedDate, pro])

  async function handleBook() {
    if (!service || !selectedDate || !selectedSlot) return
    if (isDemoPro(pro.id)) {
      setError('Profil de démonstration : la réservation est désactivée.')
      return
    }
    setError('')
    setLoading(true)
    try {
      const { data } = await api.post<Appointment>('/appointments', {
        proId: pro.id,
        serviceId: service.id,
        date: format(selectedDate, 'yyyy-MM-dd'),
        startTime: selectedSlot,
        notes: notes || undefined,
        ...(!isClient && { guest }),
      })
      setBooked(data)
    } catch (err: any) {
      const fields = Object.keys(err.response?.data?.errors?.fieldErrors ?? {})
      setError(
        fields.includes('guest')
          ? 'Vérifiez votre nom, votre email et votre téléphone.'
          : err.response?.data?.message || 'Erreur lors de la réservation'
      )
    } finally {
      setLoading(false)
    }
  }

  if (booked) {
    return (
      <div ref={confirmation} role="status" className="bg-white rounded-2xl p-6 text-center scroll-mt-24">
        <div className="w-12 h-12 bg-rose rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-6 h-6 text-gold" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold mb-2">{booked.depositUrl ? 'Plus qu\'une étape' : 'Rendez-vous réservé !'}</h3>
        <p className="text-sm text-soft mb-4">
          Votre demande a été envoyée à {pro.name}.{' '}
          {isClient
            ? 'Vous recevrez une confirmation prochainement.'
            : `Elle vous contactera au ${guest.phone} ou à ${guest.email} pour confirmer.`}
        </p>
        {booked.depositUrl && (
          <div className="mb-4 space-y-3">
            <DepositNotice appointment={booked} proName={pro.name} />
            {!isClient && !TEST_MODE && (
              <p className="text-xs text-soft">
                Sans compte, vous ne retrouverez pas ce bouton plus tard : payez maintenant ou gardez cette page ouverte.
              </p>
            )}
          </div>
        )}
        {isClient ? (
          <button onClick={() => navigate('/mes-rendez-vous')} className={booked.depositUrl ? 'btn-mute' : 'btn-primary'}>
            Voir mes rendez-vous
          </button>
        ) : !user && (
          <p className="text-xs text-soft">
            Avec un{' '}
            <button onClick={() => navigate('/inscription')} className="text-gold underline">
              compte cliente
            </button>
            , vous pourriez aussi échanger par message avec {pro.name}.
          </p>
        )}
      </div>
    )
  }

  if (!service) {
    return (
      <div className="bg-white rounded-2xl p-6">
        <h2 className="text-lg font-semibold mb-1">Votre rendez-vous</h2>
        <p className="text-soft text-[15px]">
          Choisissez une prestation pour voir les créneaux libres
          {selectedDate && ` du ${format(selectedDate, 'EEEE d MMMM', { locale: fr })}`}.
        </p>
        {pro.depositEnabled && !!pro.depositValue && (
          <p className="text-sm mt-3">
            Acompte demandé : {pro.depositPercent ? `${String(pro.depositValue).replace('.', ',')} % du prix` : formatPrice(pro.depositValue)}, par PayPal.
          </p>
        )}
      </div>
    )
  }

  const deposit = depositFor(pro, service.price)

  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Votre rendez-vous</h2>
        <p>{service.name}, {formatPrice(service.price)}</p>
      </div>

      {deposit && (
        <div className="bg-cream rounded-xl p-4 text-sm">
          <p className="font-semibold">Acompte de {formatPrice(deposit)} demandé</p>
          <p className="mt-1">
            À payer par PayPal dans les {pro.depositHours ?? 24} h après la réservation, sinon le rendez-vous risque d'être annulé.
          </p>
          {pro.depositTerms && <p className="mt-2 text-soft whitespace-pre-line">Conditions d'annulation : {pro.depositTerms}</p>}
        </div>
      )}

      <div>
        <p className="label">
          {selectedDate ? format(selectedDate, 'EEEE d MMMM', { locale: fr }).replace(/^./, (c) => c.toUpperCase()) : 'Choisissez une date'}
        </p>
        <BookingCalendar
          selected={selectedDate}
          onSelect={setSelectedDate}
          availabilities={pro.availabilities || []}
          unavailableDates={pro.unavailableDates}
        />
      </div>

      {/* Créneaux */}
      {selectedDate && (
        <div>
          <p className="label">Choisissez une heure</p>
          {slotsLoading ? (
            <p className="text-sm text-soft">Recherche des créneaux…</p>
          ) : slots.some((s) => s.available) ? (
            <div className="grid grid-cols-4 gap-2">
              {slots.filter((s) => s.available).map((slot) => (
                <button
                  key={slot.time}
                  onClick={() => setSelectedSlot(slot.time)}
                  aria-pressed={selectedSlot === slot.time}
                  className={`slot ${selectedSlot === slot.time ? 'slot-on' : ''}`}
                >
                  {slot.time}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-soft">Pas de créneau libre ce jour, choisissez une autre date.</p>
          )}
        </div>
      )}

      {/* Notes */}
      {selectedSlot && (
        <div>
          <label className="label">Notes (optionnel)</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Précisions sur votre demande..."
            className="input resize-none h-20"
          />
        </div>
      )}

      {/* Coordonnées, pour une réservation sans compte cliente */}
      {selectedSlot && !isClient && (
        <div className="space-y-3">
          <label className="label">Vos coordonnées</label>
          <input type="text" className="input" placeholder="Nom et prénom" autoComplete="name"
            value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} />
          <input type="email" className="input" placeholder="votre@email.fr" autoComplete="email"
            value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} />
          <input type="tel" className="input" placeholder="06 00 00 00 00" autoComplete="tel"
            value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} />
        </div>
      )}

      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* Bouton réserver */}
      <button
        onClick={handleBook}
        disabled={
          !selectedDate || !selectedSlot || loading ||
          (!isClient && (guest.name.trim().length < 2 || !guest.email.includes('@') || guest.phone.trim().length < 6))
        }
        className="btn-primary w-full"
      >
        {loading ? 'Réservation...' : selectedSlot ? `Réserver à ${selectedSlot}` : 'Réserver'}
      </button>

      {!user && (
        <p className="text-xs text-center text-soft">
          Pas besoin de compte. Déjà cliente ?{' '}
          <button onClick={() => navigate('/connexion')} className="text-gold underline">
            Connectez-vous
          </button>{' '}
          pour retrouver vos rendez-vous.
        </p>
      )}
    </div>
  )
}
