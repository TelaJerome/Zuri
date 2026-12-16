import { ProProfile } from '../../types'
import { formatPrice } from '../../lib/format'
import { TEST_MODE } from '../../lib/testMode'

export interface DepositForm {
  enabled: boolean
  paypalMe: string
  value: string
  percent: boolean
  hours: number
  terms: string
}

export const depositFormOf = (p: ProProfile): DepositForm => ({
  enabled: !!p.depositEnabled,
  paypalMe: p.paypalMe || '',
  value: p.depositValue ? String(p.depositValue).replace('.', ',') : '',
  percent: !!p.depositPercent,
  hours: p.depositHours ?? 24,
  terms: p.depositTerms || '',
})

// « 12,50 » → 12.5 ; vide ou illisible → null
export const depositPayload = (d: DepositForm) => ({ ...d, value: Number(d.value.replace(',', '.')) || null })

const HOURS = [12, 24, 48, 72]

// Acompte facultatif, payé à la pro par PayPal
export default function DepositEditor({ value, onChange }: { value: DepositForm; onChange: (d: DepositForm) => void }) {
  const set = (changed: Partial<DepositForm>) => onChange({ ...value, ...changed })
  const amount = Number(value.value.replace(',', '.'))
  return (
    <div className="card p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Acompte <span className="text-soft font-normal text-sm">(facultatif)</span></h2>
        <p className="text-sm text-soft mt-1">
          La cliente vous paie directement par PayPal. Zuri ne prend rien et ne voit pas le paiement :
          vérifiez votre PayPal avant de confirmer le rendez-vous.
        </p>
        {TEST_MODE && (
          <p className="text-sm font-medium mt-2">
            Version test : vous pouvez essayer ces réglages, mais les clientes ne peuvent pas encore payer.
          </p>
        )}
      </div>

      <label className="flex items-center gap-3 min-h-[2.75rem] cursor-pointer">
        <input type="checkbox" className="w-5 h-5 accent-[#211E1C]" checked={value.enabled}
          onChange={(e) => set({ enabled: e.target.checked })} />
        <span className="font-medium text-sm">Demander un acompte à la réservation</span>
      </label>

      {value.enabled && (
        <>
          <div>
            <label htmlFor="paypal" className="label">Votre lien PayPal.me</label>
            <input id="paypal" className="input" placeholder="paypal.me/votrenom" autoCapitalize="none" autoCorrect="off"
              spellCheck={false} value={value.paypalMe} onChange={(e) => set({ paypalMe: e.target.value })} />
            <p className="text-xs text-soft mt-1.5">
              Il se crée gratuitement dans PayPal.{' '}
              <a href="https://www.paypal.com/paypalme/" target="_blank" rel="noopener noreferrer" className="text-gold underline">
                Trouver mon lien
              </a>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="depot" className="label">Montant</label>
              <div className="flex gap-2">
                <input id="depot" className="input min-w-0" inputMode="decimal" placeholder={value.percent ? '30' : '20'}
                  value={value.value} onChange={(e) => set({ value: e.target.value.replace(/[^\d.,]/g, '') })} />
                <select aria-label="Unité" className="input !w-auto !px-2" value={value.percent ? '%' : '€'}
                  onChange={(e) => set({ percent: e.target.value === '%' })}>
                  <option>€</option>
                  <option>%</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="delai" className="label">Délai pour payer</label>
              <select id="delai" className="input" value={value.hours} onChange={(e) => set({ hours: Number(e.target.value) })}>
                {HOURS.map((h) => <option key={h} value={h}>{h} h</option>)}
              </select>
            </div>
          </div>
          {amount > 0 && (
            <p className="text-xs text-soft">
              {value.percent
                ? `Par exemple, ${formatPrice(Math.round(50 * Math.min(amount, 100)) / 100)} pour une prestation à 50 €.`
                : `${formatPrice(amount)} par rendez-vous, sans dépasser le prix de la prestation.`}
            </p>
          )}

          <div>
            <label htmlFor="conditions" className="label">Conditions d'annulation <span className="text-soft">(conseillé)</span></label>
            <textarea id="conditions" className="input h-20 resize-none" maxLength={500} value={value.terms}
              placeholder="Exemple : remboursé si vous annulez au moins 48 h avant."
              onChange={(e) => set({ terms: e.target.value })} />
            <p className="text-xs text-soft mt-1.5">
              Affichées avant la réservation. Les clientes qui ont un compte reçoivent aussi un rappel de votre part dans leurs messages.
            </p>
          </div>
        </>
      )}
    </div>
  )
}
