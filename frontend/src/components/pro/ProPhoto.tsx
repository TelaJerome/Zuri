import { ProProfile } from '../../types'

// Photo d'une pro, ou l'initiale de son nom tant qu'elle n'en a pas mis
export default function ProPhoto({ pro, className = '' }: { pro: Pick<ProProfile, 'name' | 'photoUrl'>; className?: string }) {
  return pro.photoUrl ? (
    <img src={pro.photoUrl} alt="" loading="lazy" className={`w-full h-full object-cover ${className}`} />
  ) : (
    <div aria-hidden="true" className={`w-full h-full bg-rose flex items-center justify-center font-logo text-6xl text-gold ${className}`}>
      {pro.name[0]?.toUpperCase()}
    </div>
  )
}
