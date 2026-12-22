import { Router } from 'express'
import {
  bookAppointment,
  getMyAppointments,
  getMyUpdates,
  markMyUpdatesSeen,
  getProAppointments,
  getProPendingCount,
  updateAppointmentStatus,
} from '../controllers/appointment.controller'
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.middleware'

const router = Router()

// Ouvert aux visiteurs : une cliente connectée réserve avec son compte, les autres donnent leurs coordonnées
router.post('/', optionalAuth, bookAppointment)
router.get('/mine', authenticate, getMyAppointments)
router.get('/mine/updates', authenticate, requireRole('CLIENT'), getMyUpdates)
router.post('/mine/updates/seen', authenticate, requireRole('CLIENT'), markMyUpdatesSeen)
router.get('/pro', authenticate, requireRole('PRO'), getProAppointments)
router.get('/pro/pending-count', authenticate, requireRole('PRO'), getProPendingCount)
router.patch('/:id/status', authenticate, updateAppointmentStatus)

export default router
