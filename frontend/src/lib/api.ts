import axios from 'axios'

// Données fictives uniquement en dev, ou si VITE_DEMO_MODE=true est défini au build
export const DEMO_MODE = import.meta.env.DEV || import.meta.env.VITE_DEMO_MODE === 'true'

const api = axios.create({ baseURL: '/api' })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('zuri_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (r) => r,
  (err) => {
    // Un 401 à la connexion ou à l'inscription (mauvais mot de passe) est affiché par le formulaire
    const url: string = err.config?.url ?? ''
    const isAuthRequest = url.startsWith('/auth/login') || url.startsWith('/auth/register')
    if (err.response?.status === 401 && !isAuthRequest) {
      localStorage.removeItem('zuri_token')
      window.location.href = `/connexion?retour=${encodeURIComponent(window.location.pathname)}`
    }
    return Promise.reject(err)
  }
)

export default api
