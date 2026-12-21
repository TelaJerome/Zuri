import { useEffect, useState } from 'react'
import api from './api'
import { useAuthStore } from './store'
import { Appointment } from '../types'

const POLL_MS = 60_000

// Nombre de demandes de rendez-vous à venir encore en attente, pour la pastille du menu (pros seulement)
export function usePendingAppointmentsCount() {
  const { user } = useAuthStore()
  const [count, setCount] = useState(0)
  const isPro = user?.role === 'PRO'

  useEffect(() => {
    if (!isPro) {
      setCount(0)
      return
    }
    let active = true
    const load = () =>
      api.get<Appointment[]>('/appointments/pro')
        .then(({ data }) => {
          const today = new Date()
          today.setHours(0, 0, 0, 0)
          if (active) setCount(data.filter((a) => a.status === 'PENDING' && new Date(a.date) >= today).length)
        })
        .catch(() => {})
    load()
    const timer = setInterval(load, POLL_MS)
    // Remis à jour quand la pro confirme ou refuse une demande depuis son espace
    window.addEventListener('zuri:appointments-changed', load)
    window.addEventListener('focus', load)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('zuri:appointments-changed', load)
      window.removeEventListener('focus', load)
    }
  }, [isPro])

  return count
}
