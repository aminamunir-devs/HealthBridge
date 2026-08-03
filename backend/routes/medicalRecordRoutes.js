import express from 'express';
import {
  createMedicalRecord,
  getMedicalRecords,
} from '../controllers/medicalRecordController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.post('/', authorizeRoles('Doctor', 'Admin'), createMedicalRecord);
router.get('/', authorizeRoles('Admin', 'Doctor', 'Patient'), getMedicalRecords);

export default router;