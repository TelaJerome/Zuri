import { Appointment } from '../../types'
import { formatPrice } from '../../lib/format'
import { formatDeadline } from '../../lib/deposit'
import { TEST_MODE } from '../../lib/testMode'

// Rappel et bouton de paiement, tant que la pro n'a pas confirmé le rendez-vous
export default function DepositNotice({ appointment, proName }: { appointment: Appointment; proName?: string }) {
  const { depositAmount, depositDueAt, depositUrl, depositTerms } = appointment
  if (!depositAmount || !depositDueAt || !depositUrl) return null
  const late = new Date(depositDueAt) < new Date()
  return (
    <div className="bg-cream rounded-xl p-4 text-left text-sm space-y-3">
      <p>
        <strong className="font-semibold">Pensez à payer l'acompte de {formatPrice(depositAmount)}</strong>{' '}
        {late
          ? <>: le délai était fixé au {formatDeadline(depositDueAt)}. Votre rendez-vous risque d'être annulé.</>
          : <>avant le {formatDeadline(depositDueAt)}, sinon votre rendez-vous risque d'être annulé.</>}
      </p>
      {TEST_MODE ? (
        // Les rendez-vous du test ne sont pas réels : personne ne doit payer pour de vrai
        <>
          <button type="button" disabled className="btn-primary w-full">Payer {formatPrice(depositAmount)} avec PayPal</button>
          <p className="font-semibold">Version test : le paiement est désactivé, ne payez rien.</p>
        </>
      ) : (
        <a href={depositUrl} target="_blank" rel="noopener noreferrer" className="btn-primary w-full">
          Payer {formatPrice(depositAmount)} avec PayPal
        </a>
      )}
      <p className="text-xs text-soft">
        Vous payez directement {proName ?? 'la professionnelle'}, qui confirmera ensuite le rendez-vous. Dans PayPal,
        choisissez le paiement d'un bien ou service, pas « entre proches » : vous serez mieux protégée. Déjà payé ?
        Il n'y a rien d'autre à faire.
      </p>
      {depositTerms && <p className="text-xs text-soft whitespace-pre-line">Conditions d'annulation : {depositTerms}</p>}
    </div>
  )
}
