// Express 4 ignore les erreurs des fonctions async : sans ceci, une seule requête en échec
// arrête tout le serveur. On les transmet à next(), donc à errorHandler.
const Layer: any = require('express/lib/router/layer')

Layer.prototype.handle_request = function (req: unknown, res: unknown, next: (err?: unknown) => void) {
  const fn = this.handle
  // Plus de 3 paramètres : gestionnaire d'erreurs, pas un gestionnaire de requête
  if (fn.length > 3) return next()
  try {
    const result = fn(req, res, next)
    if (result instanceof Promise) result.catch((err) => next(err || new Error('Erreur inconnue')))
  } catch (err) {
    next(err)
  }
}
