import express from 'express';
import { getInvoices, payInvoice } from '../controllers/invoiceController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', authorizeRoles('Admin', 'Doctor', 'Patient'), getInvoices);

// Fix: Allow both 'Admin' AND 'Doctor' to mark invoices as paid
router.put('/:id/pay', authorizeRoles('Admin', 'Doctor'), payInvoice);

export default router;