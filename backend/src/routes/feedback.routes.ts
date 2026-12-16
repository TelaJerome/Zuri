import { Router } from 'express'
import { createFeedback } from '../controllers/feedback.controller'
import { optionalAuth } from '../middleware/auth.middleware'

const router = Router()

router.post('/', optionalAuth, createFeedback)

export default router
