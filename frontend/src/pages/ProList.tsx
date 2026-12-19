import { Suspense, lazy, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import L from 'leaflet'
import api, { DEMO_MODE, DEMO_PREVIEW } from '../lib/api'
import { demoProsFor } from '../lib/demoPros'
import { ProProfile, Specialty } from '../types'
import ProRow from '../components/pro/ProRow'
import { Coords, hasPosition } from '../lib/geo'
import { LABELS, SPECIALTIES } from '../components/ui/SpecialtyBadge'

// Chargée à part : la carte est lourde et seule cette page s'en sert
const ProMap = lazy(() => import('../components/pro/ProMap'))

// Recherche : liste et carte côte à côte (l'une ou l'autre sur téléphone)
export default function ProList() {
  const [params, setParams] = useSearchParams()
  const specialty = params.get('specialty') as Specialty | null
  const search = params.get('search') || ''
  const city = params.get('ville') || ''
  const showMap = params.get('vue') === 'carte'

  const [pros, setPros] = useState<ProProfile[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [position, setPosition] = useState<Coords | null>(null)
  const [radius, setRadius] = useState(10000)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')

  useEffect(() => {
    let ignore = false
    setStatus('loading')
    const query = new URLSearchParams()
    if (search) query.set('search', search)
    if (city) query.set('city', city)
    if (specialty) query.set('specialty', specialty)
    const demo = DEMO_PREVIEW ? demoProsFor({ specialty, search, city }) : []
    api.get<ProProfile[]>(`/pros?${query}`)
      .then(({ data }) => { if (!ignore) { setPros([...data, ...demo]); setStatus('ready') } })
      .catch(async () => {
        if (DEMO_PREVIEW) { if (!ignore) { setPros(demo); setStatus('ready') } return }
        if (!DEMO_MODE) { if (!ignore) { setPros([]); setStatus('error') } return }
        const { MOCK_PROS } = await import('../lib/mockData')
        const has = (p: ProProfile, text: string) => `${p.name} ${p.city}`.toLowerCase().includes(text.toLowerCase())
        if (ignore) return
        setPros(MOCK_PROS.filter((p) => (!specialty || p.specialties.includes(specialty)) && has(p, search) && has(p, city)))
        setStatus('ready')
      })
    return () => { ignore = true }
  }, [search, city, specialty])

  function setParam(key: string, value: string | null) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }

  function locateMe() {
    if (position) { setPosition(null); return }
    setLocating(true)
    setLocationError('')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setPosition([coords.latitude, coords.longitude]); setLocating(false) },
      () => { setLocationError('Position introuvable : autorisez la localisation, ou indiquez votre ville.'); setLocating(false) }
    )
  }

  // Autour de moi : une pro sans position connue ne peut pas être « dans la zone »
  const results = position
    ? pros.filter((p) => hasPosition(p) && L.latLng(position).distanceTo([p.lat, p.lng]) <= radius)
    : pros

  const summary = [
    `${results.length} résultat${results.length > 1 ? 's' : ''}`,
    search && `pour « ${search} »`,
    city && `à ${city}`,
    position && 'autour de vous',
  ].filter(Boolean).join(' ')

  return (
    <div>
      <div className="flex items-center gap-2 px-5 md:px-6 py-3 border-b border-line overflow-x-auto no-scrollbar">
        <button onClick={locateMe} disabled={locating} aria-pressed={!!position} className={`pill gap-2 ${position ? 'pill-on' : 'pill-off'}`}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
            <circle cx="12" cy="11" r="3" />
          </svg>
          {locating ? 'Localisation…' : 'Autour de moi'}
        </button>
        {position && (
          <select aria-label="Distance" value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="pill pill-off pr-2">
            {[2, 5, 10, 20, 50].map((km) => <option key={km} value={km * 1000}>{km} km</option>)}
          </select>
        )}
        <span className="w-px h-6 bg-line shrink-0 mx-1" />
        <button onClick={() => setParam('specialty', null)} aria-pressed={!specialty} className={`pill ${specialty ? 'pill-off' : 'pill-on'}`}>Tout</button>
        {SPECIALTIES.map((s) => (
          <button key={s} onClick={() => setParam('specialty', s)} aria-pressed={specialty === s} className={`pill ${specialty === s ? 'pill-on' : 'pill-off'}`}>
            {LABELS[s]}
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-[minmax(0,58fr)_minmax(0,42fr)]">
        <div className={showMap ? 'hidden md:block' : ''}>
          <div className="bg-fog px-5 md:px-6 py-5">
            <h1 className="text-lg font-semibold">Choisissez votre professionnelle</h1>
            <p className="text-soft text-[15px]" role="status">
              {locationError || (status === 'loading' ? 'Recherche en cours…' : summary)}
            </p>
          </div>

          {status === 'loading' ? (
            [0, 1, 2].map((i) => (
              <div key={i} className="grid sm:grid-cols-[200px_1fr] xl:grid-cols-[280px_1fr] gap-6 p-5 md:p-6 border-b border-line animate-pulse">
                <div className="aspect-[4/3] rounded-xl bg-fog" />
                <div className="space-y-3"><div className="h-6 w-1/2 bg-fog rounded" /><div className="h-4 w-1/3 bg-fog rounded" /></div>
              </div>
            ))
          ) : results.length === 0 ? (
            <div className="text-center px-6 py-20">
              <p className="text-xl mb-2">{status === 'error' ? 'Le serveur ne répond pas' : 'Aucune professionnelle trouvée'}</p>
              <p className="text-soft mb-6">
                {status === 'error' ? 'Réessayez dans une minute.' : 'Essayez une autre ville ou une autre prestation.'}
              </p>
              {status === 'error'
                ? <button onClick={() => window.location.reload()} className="btn-primary">Réessayer</button>
                : <button onClick={() => { setPosition(null); setParams({}) }} className="btn-primary">Voir toutes les professionnelles</button>}
            </div>
          ) : (
            results.map((pro) => <ProRow key={pro.id} pro={pro} />)
          )}
        </div>

        <div className={`${showMap ? '' : 'hidden'} md:block md:sticky md:top-16 h-[calc(100dvh-10.5rem)] md:h-[calc(100dvh-4rem)] bg-fog`}>
          <Suspense fallback={null}>
            <ProMap pros={results} around={position && { center: position, radius }} visible={showMap || window.innerWidth >= 768} />
          </Suspense>
        </div>
      </div>

      <button onClick={() => { setParam('vue', showMap ? null : 'carte'); window.scrollTo(0, 0) }} className="md:hidden fixed bottom-4 left-4 z-40 btn-primary !rounded-full shadow-lg">
        {showMap ? 'Voir la liste' : 'Voir la carte'}
      </button>
    </div>
  )
}
