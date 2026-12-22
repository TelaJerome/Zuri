import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { usePendingRequests } from '../../lib/appointments'

// Nombre de demandes déjà signalées : la fenêtre ne revient qu'avec une nouvelle demande
const SEEN_KEY = 'zuri_requests_seen'

// Petite fenêtre qui prévient la pro d'une demande de rendez-vous, sur toutes les pages sauf son agenda
export default function RequestsNotice() {
  const count = usePendingRequests()
  const { pathname } = useLocation()
  const [seen, setSeen] = useState(() => Number(sessionStorage.getItem(SEEN_KEY) ?? 0))

  // Une fois des demandes traitées, une prochaine demande doit de nouveau s'afficher
  useEffect(() => {
    if (count !== null && count < seen) {
      setSeen(count)
      sessionStorage.setItem(SEEN_KEY, String(count))
    }
  }, [count, seen])

  function dismiss() {
    setSeen(count ?? 0)
    sessionStorage.setItem(SEEN_KEY, String(count ?? 0))
  }

  if (count === null || count <= seen || pathname === '/pro/dashboard') return null

  return (
    <div role="status" className="fixed z-50 bottom-20 inset-x-4 sm:left-auto sm:right-4 sm:w-96 card bg-white shadow-lg p-4 flex gap-3 items-start">
      <span className="w-9 h-9 shrink-0 rounded-full bg-rose text-gold flex items-center justify-center" aria-hidden="true">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
            d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 00-4-5.7V5a2 2 0 10-4 0v.3A6 6 0 006 11v3.2a2 2 0 01-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
      </span>
      <div className="flex-1 min-w-0">
        <p className="font-semibold">{count > 1 ? `${count} demandes de rendez-vous` : 'Nouvelle demande de rendez-vous'}</p>
        <p className="text-sm text-soft mt-0.5">
          {count > 1 ? 'Elles attendent votre réponse.' : 'Une cliente attend votre réponse.'}
        </p>
        <Link to="/pro/dashboard" onClick={dismiss} className="btn-primary mt-3">Voir {count > 1 ? 'les demandes' : 'la demande'}</Link>
      </div>
      <button onClick={dismiss} aria-label="Fermer" className="text-soft hover:text-anthracite p-1 -m-1">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  )
}
