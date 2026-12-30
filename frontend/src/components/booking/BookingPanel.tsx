import { useEffect, useRef, useState } from 'react'
import { addDays, format, isValid } from 'date-fns'
import { fr } from 'date-fns/locale'
import { Appointment, ProProfile, Service, TimeSlot, User } from '../../types'
import { useAuthStore } from '../../lib/store'
import api, { DEMO_MODE } from '../../lib/api'
import { useNavigate } from 'react-router-dom'
import BookingCalendar from './BookingCalendar'
import DepositNotice from './DepositNotice'
import { formatPrice } from '../../lib/format'
import { depositFor } from '../../lib/deposit'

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

// Les heures d'après minuit sont mises à part : 02:00 « jeudi », c'est la nuit de mercredi à jeudi
function dayParts(slots: TimeSlot[], date: Date): [string, TimeSlot[]][] {
  const night = slots.filter((s) => s.time < '06:00')
  if (night.length === 0) return [['', slots]]
  const name = (d: Date) => format(d, 'EEEE', { locale: fr })
  const day = slots.filter((s) => s.time >= '06:00')
  const parts: [string, TimeSlot[]][] = [[`Nuit de ${name(addDays(date, -1))} à ${name(date)}`, night]]
  if (day.length) parts.push([`Journée et soirée de ${name(date)}`, day])
  return parts
}

export default function BookingPanel({ pro, service, initialDate }: Props) {
  const { user, setAuth } = useAuthStore()
  const navigate = useNavigate()

  const [selectedDate, setSelectedDate] = useState<Date | null>(() => {
    const date = new Date(`${initialDate}T00:00:00`)
    return isValid(date) ? date : null
  })
  const [slots, setSlots] = useState<TimeSlot[]>([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  // Sans compte, la cliente crée le sien (ou se connecte) au moment de réserver
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup')
  const [account, setAccount] = useState({ name: '', email: '', phone: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [booked, setBooked] = useState<Appointment | null>(null)
  const confirmation = useRef<HTMLDivElement>(null)

  // Les réservations se font avec un compte cliente
  const isClient = user?.role === 'CLIENT'
  const otherRole = !!user && !isClient
  const accountReady = authMode === 'login'
    ? account.email.includes('@') && account.password.length > 0
    : account.name.trim().length >= 2 && account.email.includes('@') && account.phone.trim().length >= 6 && account.password.length >= 6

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
    setError('')
    setLoading(true)
    try {
      if (!user) {
        // Création du compte (ou connexion) juste avant la réservation, sans quitter la page
        const email = account.email.trim()
        try {
          const { data } = authMode === 'signup'
            ? await api.post<{ token: string; user: User }>('/auth/register/client', {
                name: account.name.trim(), email, phone: account.phone.trim(), password: account.password,
              })
            : await api.post<{ token: string; user: User }>('/auth/login', { email, password: account.password })
          if (data.user.role !== 'CLIENT') {
            setError('Ce compte n\'est pas un compte cliente : créez-en un avec un autre email pour réserver.')
            return
          }
          setAuth(data.user, data.token)
        } catch (err: any) {
          const status = err.response?.status
          const fields = Object.keys(err.response?.data?.errors?.fieldErrors ?? {})
          if (status === 409) {
            setAuthMode('login')
            setError('Cet email a déjà un compte : entrez votre mot de passe pour réserver.')
          } else if (status === 401) {
            setError('Email ou mot de passe incorrect.')
          } else if (fields.length) {
            setError('Vérifiez votre nom, votre email, votre téléphone et votre mot de passe (6 caractères minimum).')
          } else {
            setError(err.response?.data?.message || 'La création du compte a échoué.')
          }
          return
        }
      }
      const { data } = await api.post<Appointment>('/appointments', {
        proId: pro.id,
        serviceId: service.id,
        date: format(selectedDate, 'yyyy-MM-dd'),
        startTime: selectedSlot,
        notes: notes || undefined,
      })
      setBooked(data)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Erreur lors de la réservation')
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
          Votre demande a été envoyée à {pro.name}. Vous serez prévenue ici dès qu'elle l'aura confirmée,
          et vous retrouverez ce rendez-vous dans « Mes rendez-vous ».
        </p>
        {booked.depositUrl && (
          <div className="mb-4 space-y-3">
            <DepositNotice appointment={booked} proName={pro.name} />
          </div>
        )}
        <button onClick={() => navigate('/mes-rendez-vous')} className={booked.depositUrl ? 'btn-mute' : 'btn-primary'}>
          Voir mes rendez-vous
        </button>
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
          sessions={pro.sessions}
        />
      </div>

      {/* Créneaux */}
      {selectedDate && (
        <div>
          <p className="label">Choisissez une heure</p>
          {slotsLoading ? (
            <p className="text-sm text-soft">Recherche des créneaux…</p>
          ) : slots.some((s) => s.available) ? (
            <div className="space-y-3">
              {dayParts(slots.filter((s) => s.available), selectedDate).map(([title, part]) => (
                <div key={title}>
                  {title && <p className="text-xs text-soft mb-1.5">{title}</p>}
                  <div className="grid grid-cols-4 gap-2">
                    {part.map((slot) => (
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
                </div>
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

      {/* Sans compte : inscription (ou connexion) dans le formulaire, sans perdre le créneau choisi */}
      {selectedSlot && !user && (
        <div className="space-y-3">
          <div>
            <p className="label !mb-0.5">{authMode === 'signup' ? 'Créez votre compte pour réserver' : 'Connectez-vous pour réserver'}</p>
            <p className="text-xs text-soft">
              {authMode === 'signup'
                ? 'Il vous servira à suivre vos rendez-vous et à échanger avec la professionnelle.'
                : 'Votre créneau reste sélectionné.'}
            </p>
          </div>
          {authMode === 'signup' && (
            <input type="text" className="input" placeholder="Prénom et nom" autoComplete="name" aria-label="Prénom et nom"
              value={account.name} onChange={(e) => setAccount({ ...account, name: e.target.value })} />
          )}
          <input type="email" className="input" placeholder="votre@email.fr" autoComplete="email" aria-label="Email"
            value={account.email} onChange={(e) => setAccount({ ...account, email: e.target.value })} />
          {authMode === 'signup' && (
            <input type="tel" className="input" placeholder="Téléphone (06 00 00 00 00)" autoComplete="tel" aria-label="Téléphone"
              value={account.phone} onChange={(e) => setAccount({ ...account, phone: e.target.value })} />
          )}
          <input type="password" className="input" aria-label="Mot de passe"
            placeholder={authMode === 'signup' ? 'Mot de passe (6 caractères minimum)' : 'Mot de passe'}
            autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
            value={account.password} onChange={(e) => setAccount({ ...account, password: e.target.value })} />
          <p className="text-xs text-soft">
            {authMode === 'signup' ? 'Déjà un compte ? ' : 'Pas encore de compte ? '}
            <button type="button" className="text-gold underline"
              onClick={() => { setAuthMode(authMode === 'signup' ? 'login' : 'signup'); setError('') }}>
              {authMode === 'signup' ? 'Connectez-vous' : 'Créez-le ici'}
            </button>
          </p>
        </div>
      )}

      {otherRole && (
        <p className="text-sm bg-cream rounded-xl px-4 py-3">
          Les réservations se font avec un compte cliente. Déconnectez-vous puis réservez avec un compte cliente.
        </p>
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
          otherRole || (!user && !accountReady)
        }
        className="btn-primary w-full"
      >
        {loading ? 'Réservation...' : selectedSlot ? (user ? `Réserver à ${selectedSlot}` : `${authMode === 'signup' ? 'Créer mon compte' : 'Me connecter'} et réserver à ${selectedSlot}`) : 'Réserver'}
      </button>

    </div>
  )
}
