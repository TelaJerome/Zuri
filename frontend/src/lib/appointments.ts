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
    // Et quand la pro revient sur l'onglet du site
    window.addEventListener('focus', load)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener(APPOINTMENTS_CHANGED, load)
      window.removeEventListener('focus', load)
    }
  }, [isPro])

  return count
}

export const UPDATES_SEEN = 'zuri:updates-seen'

export interface AppointmentUpdate {
  id: string
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED'
  date: string
  startTime: string
  service: { name: string } | null
  pro: { name: string } | null
}

// Réponses des pros (confirmé ou refusé) que la cliente n'a pas encore vues, rafraîchies régulièrement
export function useAppointmentUpdates() {
  const { user } = useAuthStore()
  const [updates, setUpdates] = useState<AppointmentUpdate[]>([])
  const isClient = user?.role === 'CLIENT'

  useEffect(() => {
    if (!isClient) {
      setUpdates([])
      return
    }
    let active = true
    const load = () =>
      api.get<AppointmentUpdate[]>('/appointments/mine/updates')
        .then(({ data }) => { if (active) setUpdates(data) })
        .catch(() => {})
    load()
    const timer = setInterval(load, POLL_MS)
    window.addEventListener(UPDATES_SEEN, load)
    window.addEventListener('focus', load)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener(UPDATES_SEEN, load)
      window.removeEventListener('focus', load)
    }
  }, [isClient])

  return updates
}

// La cliente a vu les réponses : plus de bulle ni de fenêtre jusqu'à la prochaine
export async function markUpdatesSeen() {
  await api.post('/appointments/mine/updates/seen').catch(() => {})
  window.dispatchEvent(new Event(UPDATES_SEEN))
}
