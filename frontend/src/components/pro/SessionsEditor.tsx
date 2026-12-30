import { useState } from 'react'
import { addDays, format } from 'date-fns'
import api from '../../lib/api'
import { dayOf, openPeriods, parisNow, periodLabel, shortDay, timeOf } from '../../lib/sessions'
import { Period, ProSession } from '../../types'

const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)
const DAYS_AHEAD = 30

const nextDay = (day: string, n = 1) => format(addDays(new Date(`${day}T12:00:00`), n), 'yyyy-MM-dd')

// Demi-heure suivante, pour une session qui commence maintenant
function nextHalfHour() {
  const now = parisNow()
  const slot = TIMES.find((t) => t > timeOf(now))
  return slot ? `${dayOf(now)}T${slot}` : `${nextDay(dayOf(now))}T00:00`
}

// Ce qui empêche d'enregistrer, sinon null (mêmes règles que le serveur)
function errorOf(s: ProSession) {
  if (s.breaks.some((b) => !timeOf(b.startsAt) || !timeOf(b.endsAt))) return 'Choisissez les heures de la pause.'
  if (s.endsAt <= s.startsAt) return 'La fin doit être après le début.'
  if (s.endsAt <= parisNow()) return 'Cette session est déjà terminée.'
  if (s.breaks.some((b) => b.endsAt <= b.startsAt)) return 'Chaque pause doit finir après son début.'
  if (s.breaks.some((b) => b.startsAt < s.startsAt || b.endsAt > s.endsAt)) return 'Les pauses doivent être pendant la session.'
  const sorted = [...s.breaks].sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  if (sorted.some((b, i) => i > 0 && b.startsAt < sorted[i - 1].endsAt)) return 'Deux pauses se chevauchent.'
  return null
}

function Moment({ label, value, days, onChange }: { label: string; value: string; days: string[]; onChange: (v: string) => void }) {
  const today = dayOf(parisNow())
  const name = (d: string) => (d === today ? "Aujourd'hui" : d === nextDay(today) ? 'Demain' : shortDay(d))
  // Une valeur hors liste (heure pas encore choisie, jour passé) reste visible au lieu d'être changée en silence
  const dayList = days.includes(dayOf(value)) ? days : [dayOf(value), ...days]
  const timeList = TIMES.includes(timeOf(value)) ? TIMES : [timeOf(value), ...TIMES]
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-soft w-6 flex-shrink-0">{label}</span>
      <select aria-label={`${label}, jour`} className="input flex-1 min-w-0 !pl-3 !pr-1" value={dayOf(value)}
        onChange={(e) => onChange(`${e.target.value}T${timeOf(value)}`)}>
        {dayList.map((d) => <option key={d} value={d}>{name(d)}</option>)}
      </select>
      <select aria-label={`${label}, heure`} className="input !w-[5.5rem] !pl-3 !pr-1" value={timeOf(value)}
        onChange={(e) => onChange(`${dayOf(value)}T${e.target.value}`)}>
        {timeList.map((t) => <option key={t} value={t} disabled={!t}>{t || 'Heure'}</option>)}
      </select>
    </div>
  )
}

// Ouvertures à date précise (soirée, nuit, plusieurs jours), avec autant de pauses que voulu
export default function SessionsEditor({ sessions, onSave }: { sessions: ProSession[]; onSave: (s: ProSession[]) => void }) {
  const [draft, setDraft] = useState<ProSession | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const current = sessions.filter((s) => s.endsAt > parisNow())

  async function save(next: ProSession[]) {
    setSaving(true)
    setError('')
    try {
      const { data } = await api.put<ProSession[]>('/pros/me/sessions',
        next.map(({ startsAt, endsAt, breaks }) => ({ startsAt, endsAt, breaks })))
      onSave(data)
      setDraft(null)
    } catch (err: any) {
      setError(err.response?.data?.message || 'L\'enregistrement a échoué, réessayez.')
    } finally {
      setSaving(false)
    }
  }

  function start() {
    const startsAt = nextHalfHour()
    setError('')
    setDraft({ id: '', startsAt, endsAt: `${nextDay(dayOf(startsAt))}T20:00`, breaks: [] })
  }

  function addBreak() {
    setDraft((d) => {
      if (!d) return d
      // Les heures restent vides : c'est à la pro de les choisir
      const day = dayOf(d.breaks.length ? d.breaks[d.breaks.length - 1].endsAt : d.startsAt)
      return { ...d, breaks: [...d.breaks, { startsAt: `${day}T`, endsAt: `${day}T` }] }
    })
  }

  const setBreak = (i: number, changed: Partial<Period>) =>
    setDraft((d) => d && { ...d, breaks: d.breaks.map((b, j) => (j === i ? { ...b, ...changed } : b)) })

  const today = dayOf(parisNow())
  const allDays = Array.from({ length: DAYS_AHEAD + 1 }, (_, i) => nextDay(today, i))
  const invalid = draft && errorOf(draft)

  return (
    <div className="card p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Sessions jour et nuit</h2>
        <p className="text-sm text-soft mt-1">
          Pour recevoir à des heures inhabituelles, même après minuit. Les clientes peuvent réserver tout de suite,
          et la session remplace vos horaires habituels pendant sa durée.
        </p>
      </div>

      {!draft && current.map((s) => (
        <div key={s.id} className="border border-line rounded-xl p-4">
          <ul className="text-sm font-medium space-y-1">
            {openPeriods(s).map((p) => <li key={p.startsAt}>{periodLabel(p)}</li>)}
          </ul>
          <div className="flex gap-4 mt-3">
            <button onClick={() => { setError(''); setDraft(s) }} className="link text-sm">Modifier</button>
            <button
              onClick={() => { if (confirm('Supprimer cette session ? Les rendez-vous déjà pris sont gardés.')) save(current.filter((c) => c.id !== s.id)) }}
              disabled={saving}
              className="text-sm text-red-600 hover:underline"
            >
              Supprimer
            </button>
          </div>
        </div>
      ))}

      {!draft && <button onClick={start} className="btn-primary">Ouvrir une session</button>}

      {draft && (
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="label !mb-0">Je reçois</p>
            <Moment label="De" value={draft.startsAt} days={allDays} onChange={(startsAt) => setDraft({ ...draft, startsAt })} />
            <Moment label="À" value={draft.endsAt} days={allDays} onChange={(endsAt) => setDraft({ ...draft, endsAt })} />
          </div>

          {draft.breaks.map((b, i) => (
            <div key={i} className="bg-fog rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Pause{draft.breaks.length > 1 ? ` ${i + 1}` : ''}</p>
                <button onClick={() => setDraft({ ...draft, breaks: draft.breaks.filter((_, j) => j !== i) })}
                  className="text-sm text-red-600 hover:underline">Retirer</button>
              </div>
              <Moment label="De" value={b.startsAt} days={allDays} onChange={(startsAt) => setBreak(i, { startsAt })} />
              <Moment label="À" value={b.endsAt} days={allDays} onChange={(endsAt) => setBreak(i, { endsAt })} />
            </div>
          ))}
          {draft.breaks.length < 10 && <div>
            <button onClick={addBreak} className="btn-mute">+ Ajouter une pause</button>
            {draft.breaks.length === 0 && <p className="text-xs text-soft mt-2">Facultatif : sans pause, vous recevez non-stop.</p>}
          </div>}

          {!invalid && (
            <div className="bg-cream rounded-xl p-4 text-sm">
              <p className="font-semibold mb-1">Les clientes pourront réserver{draft.breaks.length === 0 && ', non-stop'} :</p>
              <ul className="space-y-0.5">{openPeriods(draft).map((p) => <li key={p.startsAt}>{periodLabel(p)}</li>)}</ul>
            </div>
          )}
          {(invalid || error) && <p role="alert" className="text-sm text-red-600">{invalid || error}</p>}

          <div className="flex gap-3">
            <button onClick={() => save([...current.filter((s) => s.id !== draft.id), draft])} disabled={saving || !!invalid} className="btn-primary">
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
            <button onClick={() => { setDraft(null); setError('') }} className="btn-mute">Annuler</button>
          </div>
        </div>
      )}
      {!draft && error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
