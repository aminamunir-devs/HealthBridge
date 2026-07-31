import express from 'express';
import {
  getDoctors,
  getDoctorById,
  createDoctor,
  updateDoctor,
  deleteDoctor,
} from '../controllers/doctorController.js';


import { protect } from '../middleware/authMiddleware.js';


import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.get('/', getDoctors);
router.get('/:id', getDoctorById);

router.post('/', protect, authorizeRoles('Admin'), createDoctor);
router.put('/:id', protect, authorizeRoles('Admin'), updateDoctor);
router.delete('/:id', protect, authorizeRoles('Admin'), deleteDoctor);

export default router;