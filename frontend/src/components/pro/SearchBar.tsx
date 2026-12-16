import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { LABELS, SPECIALTIES } from '../ui/SpecialtyBadge'

const normalize = (text: string) => text.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

// Recherche « quoi / où ». Les critères vivent dans l'adresse de la page, partagés avec la liste.
export default function SearchBar({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const onResults = pathname === '/professionnelles'
  const current = onResults ? params.get('search') || '' : ''
  const currentCity = onResults ? params.get('ville') || '' : ''
  const [what, setWhat] = useState(current)
  const [where, setWhere] = useState(currentCity)

  useEffect(() => { setWhat(current); setWhere(currentCity) }, [current, currentCity])

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const next = new URLSearchParams(onResults ? params : undefined)
    const set = (key: string, value: string) => (value ? next.set(key, value) : next.delete(key))
    // « coiffure » désigne la spécialité, « balayage » ou un nom se cherche dans les fiches
    const specialty = SPECIALTIES.find((s) => normalize(LABELS[s]) === normalize(what))
    if (specialty) next.set('specialty', specialty)
    set('search', specialty ? '' : what.trim())
    set('ville', where.trim())
    navigate(`/professionnelles?${next}`)
  }

  if (compact) {
    return (
      <form onSubmit={handleSubmit} role="search" className="flex-1 min-w-0 max-w-lg flex items-center h-11 md:h-12 rounded-xl border border-line pr-1 focus-within:border-taupe">
        <input aria-label="Prestation ou nom" placeholder="Quoi ?" list="specialites" value={what} onChange={(e) => setWhat(e.target.value)}
          className="flex-1 min-w-0 w-0 bg-transparent px-3 md:px-4 text-base md:text-sm outline-none placeholder:text-soft" />
        <input aria-label="Ville ou code postal" placeholder="Où ?" value={where} onChange={(e) => setWhere(e.target.value)}
          className="flex-1 min-w-0 w-0 bg-transparent px-3 md:px-4 text-base md:text-sm outline-none border-l border-line placeholder:text-soft" />
        <button type="submit" aria-label="Rechercher" className="btn-primary !min-h-0 h-9 md:h-10 !px-3">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" />
          </svg>
        </button>
        <SpecialtyOptions />
      </form>
    )
  }

  const field = 'block w-full bg-transparent text-anthracite text-base outline-none pt-0.5 placeholder:text-[#8D8580]'
  return (
    <form onSubmit={handleSubmit} role="search" className="bg-white rounded-2xl p-3 flex flex-col sm:flex-row max-w-2xl shadow-[0_12px_40px_rgba(80,30,35,0.16)]">
      <label className="flex-1 px-3 sm:px-4 py-2 text-sm text-soft">
        Que cherchez-vous ?
        <input className={field} placeholder="Balayage, massage, un nom…" list="specialites" value={what} onChange={(e) => setWhat(e.target.value)} />
      </label>
      <label className="flex-1 px-3 sm:px-4 py-2 text-sm text-soft border-t sm:border-t-0 sm:border-l border-line">
        Où ?
        <input className={field} placeholder="Ville ou code postal" autoComplete="address-level2" value={where} onChange={(e) => setWhere(e.target.value)} />
      </label>
      <button type="submit" className="btn-primary min-h-[3.25rem] px-7 mt-2 sm:mt-0">Rechercher</button>
      <SpecialtyOptions />
    </form>
  )
}

function SpecialtyOptions() {
  return (
    <datalist id="specialites">
      {SPECIALTIES.map((s) => <option key={s} value={LABELS[s]} />)}
    </datalist>
  )
}
