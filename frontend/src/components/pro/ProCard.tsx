import { Link } from 'react-router-dom'
import { ProProfile } from '../../types'
import { LABELS } from '../ui/SpecialtyBadge'
import ProPhoto from './ProPhoto'
import { formatPrice } from '../../lib/format'

// Vignette de l'accueil
export default function ProCard({ pro }: { pro: ProProfile }) {
  const minPrice = pro.services?.[0]?.price
  return (
    <Link to={`/professionnelles/${pro.id}`} className="group block">
      <div className="aspect-[3/2] rounded-xl overflow-hidden mb-3">
        <ProPhoto pro={pro} className="transition-transform duration-500 group-hover:scale-[1.03]" />
      </div>
      <h3 className="text-lg font-medium">{pro.name}</h3>
      <p className="text-soft text-[15px]">{pro.specialties.map((s) => LABELS[s]).join(', ')} à {pro.city}</p>
      {minPrice && <p className="text-soft text-[15px]">À partir de {formatPrice(minPrice)}</p>}
    </Link>
  )
}
