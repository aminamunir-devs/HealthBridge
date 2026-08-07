import express from 'express';
import {
  createAppointment,
  getAppointments,
  getAvailableSlots,
  updateAppointmentStatus,
} from '../controllers/appointmentController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);


router.get('/slots', getAvailableSlots);


router.post('/', createAppointment);
router.get('/', getAppointments);
router.put('/:id/status', updateAppointmentStatus);

export default router;
