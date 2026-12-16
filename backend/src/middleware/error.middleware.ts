import { Request, Response, NextFunction } from 'express'
import multer from 'multer'

// Dernier recours : une erreur inattendue répond 500 au lieu d'arrêter le serveur
export function errorHandler(err: any, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) {
    next(err)
    return
  }
  if (err instanceof multer.MulterError) {
    res.status(400).json({
      message: err.code === 'LIMIT_FILE_SIZE' ? 'Photo trop lourde (5 Mo maximum)' : 'Envoi du fichier impossible',
    })
    return
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ message: 'Données invalides' })
    return
  }
  console.error(err)
  res.status(500).json({ message: 'Une erreur est survenue, réessayez' })
}
