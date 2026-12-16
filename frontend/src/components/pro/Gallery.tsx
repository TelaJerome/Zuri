import { useEffect, useRef, useState } from 'react'

const MAX_SHOWN = 5

// Grille selon le nombre de photos ; sur téléphone, une grande puis deux petites
const LAYOUTS = [
  '', 'max-w-sm', 'grid-cols-2', 'grid-cols-2 md:grid-cols-[2fr_1fr]',
  'grid-cols-2 md:grid-cols-[2fr_1fr_1fr]', 'grid-cols-2 md:grid-cols-[2fr_1fr_1fr]',
]

function cellClass(count: number, i: number) {
  if (count === 1) return 'aspect-square'
  if (count === 2) return 'aspect-square md:aspect-[3/2]'
  if (i === 0) return 'col-span-2 h-56 md:col-span-1 md:row-span-2 md:h-full'
  const small = 'h-28 md:h-[190px]'
  if (count === 4 && i === 1) return `${small} hidden md:block md:col-span-2`
  return count === 5 && i > 2 ? `${small} hidden md:block` : small
}

// Photos en haut de la fiche, toutes visibles en grand au clic
export default function Gallery({ photos, name }: { photos: string[]; name: string }) {
  const [open, setOpen] = useState<number | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (open !== null && !dialog.current?.open) dialog.current?.showModal()
    if (open === null) dialog.current?.close()
  }, [open])

  if (photos.length === 0) return null

  const shown = photos.slice(0, MAX_SHOWN)
  const move = (step: number) => setOpen((i) => (i === null ? i : (i + step + photos.length) % photos.length))

  return (
    <>
      <div className={`grid gap-3 ${LAYOUTS[shown.length]}`}>
        {shown.map((src, i) => (
          <button key={src} onClick={() => setOpen(i)} aria-label={`Agrandir la photo ${i + 1}`} className={`relative rounded-xl overflow-hidden bg-line ${cellClass(shown.length, i)}`}>
            <img src={src} alt="" className="w-full h-full object-cover" />
            {i === MAX_SHOWN - 1 && photos.length > MAX_SHOWN && (
              <span className="absolute inset-0 bg-anthracite/60 text-white flex items-center justify-center font-medium">Voir les {photos.length} photos</span>
            )}
          </button>
        ))}
      </div>
      {photos.length > 3 && (
        <button onClick={() => setOpen(0)} className="md:hidden link text-sm mt-3">Voir les {photos.length} photos</button>
      )}

      <dialog
        ref={dialog}
        onClose={() => setOpen(null)}
        onClick={(e) => { if (e.target === e.currentTarget) setOpen(null) }}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1) }}
        aria-label={`Photos de ${name}`}
        className="bg-transparent p-0 m-auto max-w-[94vw] backdrop:bg-anthracite/90"
      >
        {open !== null && (
          <div className="text-white">
            <img src={photos[open]} alt={`Photo ${open + 1} de ${name}`} className="max-h-[80dvh] max-w-full mx-auto rounded-xl" />
            <div className="flex items-center justify-center gap-3 mt-4">
              {photos.length > 1 && <button onClick={() => move(-1)} aria-label="Photo précédente" className="btn-mute text-anthracite">←</button>}
              <span className="tabular-nums text-sm">{open + 1} / {photos.length}</span>
              {photos.length > 1 && <button onClick={() => move(1)} aria-label="Photo suivante" className="btn-mute text-anthracite">→</button>}
              <button onClick={() => setOpen(null)} className="btn-mute text-anthracite">Fermer</button>
            </div>
          </div>
        )}
      </dialog>
    </>
  )
}
