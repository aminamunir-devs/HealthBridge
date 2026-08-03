import express from 'express';
import {
  createAppointment,
  getAppointments,
  updateAppointmentStatus,
} from '../controllers/appointmentController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect);

router.post('/', authorizeRoles('Admin', 'Patient'), createAppointment);
router.get('/', getAppointments);
router.put('/:id/status', authorizeRoles('Admin', 'Doctor'), updateAppointmentStatus);

export default router;