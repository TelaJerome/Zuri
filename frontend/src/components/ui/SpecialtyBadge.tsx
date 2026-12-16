import { Specialty } from '../../types'

export const LABELS: Record<Specialty, string> = {
  COIFFURE: 'Coiffure',
  ESTHETIQUE: 'Esthétique',
  NAIL_ART: 'Nail Art',
  MASSAGE: 'Massage',
  MAQUILLAGE: 'Maquillage',
}

export const SPECIALTIES = Object.keys(LABELS) as Specialty[]

export default function SpecialtyBadge({ specialty }: { specialty: Specialty }) {
  return <span className="badge bg-fog">{LABELS[specialty]}</span>
}
