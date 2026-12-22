import { useEffect, useState } from 'react'
import api from './api'
import { useAuthStore } from './store'

const POLL_MS = 30_000
export const APPOINTMENTS_CHANGED = 'zuri:appointments-changed'

// Nombre de demandes de rendez-vous à venir sans réponse de la pro, rafraîchi régulièrement
// (null tant que le premier chargement n'a pas répondu)
export function usePendingRequests() {
  const { user } = useAuthStore()
  const [count, setCount] = useState<number | null>(null)
  const isPro = user?.role === 'PRO'

  useEffect(() => {
    if (!isPro) {
      setCount(null)
      return
    }
    let active = true
    const load = () =>
      api.get<{ count: number }>('/appointments/pro/pending-count')
        .then(({ data }) => { if (active) setCount(data.count) })
        .catch(() => {})
    load()
    const timer = setInterval(load, POLL_MS)
    // Remis à jour dès que la pro confirme ou refuse une demande
    window.addEventListener(APPOINTMENTS_CHANGED, load)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener(APPOINTMENTS_CHANGED, load)
    }
  }, [isPro])

  return count
}
