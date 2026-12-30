import { Router } from 'express'
import {
  listPros,
  getProById,
  updateMyProfile,
  uploadPhoto,
  setGallery,
  upsertServices,
  setAvailabilities,
  setUnavailablePeriods,
  setSessions,
  getAvailableSlots,
} from '../controllers/pro.controller'
import { uploadImage } from '../controllers/photo.controller'
import { authenticate, requireRole } from '../middleware/auth.middleware'
import { upload } from '../middleware/upload.middleware'

const router = Router()

router.get('/', listPros)
router.get('/:id', getProById)
router.get('/:id/slots', getAvailableSlots)

router.put('/me/profile', authenticate, requireRole('PRO'), updateMyProfile)
router.post('/me/photo', authenticate, requireRole('PRO'), upload.single('photo'), uploadPhoto)
router.post('/me/images', authenticate, requireRole('PRO'), upload.single('photo'), uploadImage)
router.put('/me/gallery', authenticate, requireRole('PRO'), setGallery)
router.put('/me/services', authenticate, requireRole('PRO'), upsertServices)
router.put('/me/availabilities', authenticate, requireRole('PRO'), setAvailabilities)
router.put('/me/unavailable-periods', authenticate, requireRole('PRO'), setUnavailablePeriods)
router.put('/me/sessions', authenticate, requireRole('PRO'), setSessions)

export default router
