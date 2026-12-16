import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import api from '../../lib/api'
import { useAuthStore } from '../../lib/store'

const RATINGS = ['Très déçue', 'Plutôt déçue', 'Correct', 'Bien', 'J\'adore']

// Bouton flottant de la version test : une note et un commentaire, lus dans l'espace admin
export default function FeedbackButton() {
  const { user } = useAuthStore()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(0)
  const [message, setMessage] = useState('')
  const [name, setName] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!rating) {
      setError('Choisissez une note de 1 à 5.')
      return
    }
    setSending(true)
    setError('')
    try {
      await api.post('/feedback', { rating, message, name: name || undefined, page: pathname })
      setSent(true)
      setRating(0)
      setMessage('')
    } catch (err: any) {
      setError(err.response?.data?.message || 'L\'envoi a échoué, réessayez.')
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <button
        onClick={() => { setSent(false); setOpen(true) }}
        className="fixed bottom-4 right-4 z-40 bg-anthracite text-white text-sm font-medium px-4 py-3 rounded-full shadow-lg hover:bg-opacity-90 transition-all"
      >
        Donner mon avis
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[60] bg-anthracite/50 flex items-end sm:items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="feedback-title"
            className="bg-white rounded-2xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <h2 id="feedback-title" className="font-serif text-2xl">
                {sent ? 'Merci !' : 'Votre avis sur Zuri'}
              </h2>
              <button onClick={() => setOpen(false)} aria-label="Fermer" className="text-anthracite/50 hover:text-anthracite text-2xl leading-none">
                ×
              </button>
            </div>

            {sent ? (
              <>
                <p className="text-sm text-anthracite/70 mb-5">
                  Votre avis est enregistré. Vous pouvez en laisser d'autres au fil de vos essais.
                </p>
                <button onClick={() => setOpen(false)} className="btn-primary w-full">Fermer</button>
              </>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <span className="label">Votre note</span>
                  <div className="flex gap-2">
                    {RATINGS.map((label, i) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => { setRating(i + 1); setError('') }}
                        aria-label={`${i + 1} sur 5 : ${label}`}
                        aria-pressed={rating === i + 1}
                        className={`flex-1 h-11 rounded-xl border text-sm font-medium transition-colors ${
                          rating === i + 1 ? 'bg-taupe border-taupe text-white' : 'border-rose/50 hover:border-taupe'
                        }`}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-anthracite/50 mt-1.5 h-4">{rating ? RATINGS[rating - 1] : '1 = très déçue, 5 = j\'adore'}</p>
                </div>
                <div>
                  <label htmlFor="feedback-message" className="label">Qu'est-ce qui vous plaît, ou qu'il faudrait changer ?</label>
                  <textarea id="feedback-message" className="input h-28 resize-none" maxLength={2000}
                    value={message} onChange={(e) => setMessage(e.target.value)} />
                </div>
                {!user && (
                  <div>
                    <label htmlFor="feedback-name" className="label">Votre nom <span className="text-anthracite/40 normal-case">(facultatif)</span></label>
                    <input id="feedback-name" className="input" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                )}
                {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
                <button type="submit" disabled={sending} className="btn-primary w-full">
                  {sending ? 'Envoi…' : 'Envoyer mon avis'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  )
}
