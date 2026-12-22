import { Link, useLocation } from 'react-router-dom'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { AppointmentUpdate, markUpdatesSeen, useAppointmentUpdates } from '../../lib/appointments'

function describe(u: AppointmentUpdate) {
  const when = `${format(new Date(u.date), 'EEEE d MMMM', { locale: fr })} à ${u.startTime}`
  const what = u.service?.name ? `${u.service.name}, ${when}` : when
  return u.status === 'CONFIRMED'
    ? `${u.pro?.name ?? 'La professionnelle'} a confirmé votre rendez-vous : ${what}.`
    : `${u.pro?.name ?? 'La professionnelle'} n'a pas pu accepter votre demande : ${what}.`
}

// Petite fenêtre qui prévient la cliente de la réponse d'une pro, sur toutes les pages sauf ses rendez-vous
export default function UpdatesNotice() {
  const updates = useAppointmentUpdates()
  const { pathname } = useLocation()

  if (updates.length === 0 || pathname === '/mes-rendez-vous') return null

  const single = updates.length === 1 ? updates[0] : null
  const title = single
    ? single.status === 'CONFIRMED' ? 'Rendez-vous confirmé' : 'Demande refusée'
    : `${updates.length} réponses à vos demandes`

  return (
    <div role="status" className="fixed z-50 bottom-20 inset-x-4 sm:left-auto sm:right-4 sm:w-96 card bg-white shadow-lg p-4 flex gap-3 items-start">
      <span className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${single?.status === 'CANCELLED' ? 'bg-red-50 text-red-700' : 'bg-rose text-gold'}`} aria-hidden="true">
        {single?.status === 'CANCELLED' ? (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        )}
      </span>
      <div className="flex-1 min-w-0">
        <p className="font-semibold">{title}</p>
        {single ? (
          <p className="text-sm text-soft mt-0.5">{describe(single)}</p>
        ) : (
          <ul className="text-sm text-soft mt-1 space-y-1">
            {updates.slice(0, 3).map((u) => <li key={u.id}>{describe(u)}</li>)}
          </ul>
        )}
        <Link to="/mes-rendez-vous" onClick={() => markUpdatesSeen()} className="btn-primary mt-3">Voir mes rendez-vous</Link>
      </div>
      <button onClick={() => markUpdatesSeen()} aria-label="Fermer" className="text-soft hover:text-anthracite p-1 -m-1">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  )
}
