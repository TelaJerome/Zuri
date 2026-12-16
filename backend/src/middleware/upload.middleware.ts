import multer from 'multer'

// Fichier gardé en mémoire puis enregistré en base (voir lib/photos.ts, qui vérifie aussi son vrai format)
export const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } })
