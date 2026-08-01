import express from 'express';
import {
  getDoctors,
  getDoctorById,
  createDoctor,
  updateDoctor,
  deleteDoctor,
} from '../controllers/doctorController.js';
import { protect, admin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getDoctors);
router.get('/:id', getDoctorById);

router.post('/', admin, createDoctor);
router.put('/:id', admin, updateDoctor);
router.delete('/:id', admin, deleteDoctor);

export default router;