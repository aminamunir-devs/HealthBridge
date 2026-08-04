import express from 'express';
import { getInvoices, payInvoice } from '../controllers/invoiceController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', authorizeRoles('admin', 'doctor', 'patient', 'Admin', 'Doctor', 'Patient'), getInvoices);
router.put('/:id/pay', authorizeRoles('admin', 'doctor', 'patient', 'Admin', 'Doctor', 'Patient'), payInvoice);

export default router;