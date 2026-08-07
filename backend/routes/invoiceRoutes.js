import express from "express";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import {
  getInvoices,
  getInvoiceById,
  createInvoice,
  updateInvoice,
  recordPayment,
  cancelInvoice,
  refundInvoice,
  deleteInvoice,
} from "../controllers/invoiceController.js";
import {
  createCheckoutSession,
  handleStripeWebhook,
  refundStripePayment,
} from "../controllers/stripeController.js";

const router = express.Router();


router.post("/webhook/stripe", handleStripeWebhook);

router.use(protect);


router.get("/", getInvoices);
router.get("/:id", getInvoiceById);


router.post("/:id/checkout", createCheckoutSession);


router.post("/", authorizeRoles("Admin"), createInvoice);
router.put("/:id", authorizeRoles("Admin"), updateInvoice);
router.post("/:id/payments", authorizeRoles("Admin"), recordPayment);
router.put("/:id/cancel", authorizeRoles("Admin"), cancelInvoice);
router.post("/:id/refund", authorizeRoles("Admin"), refundInvoice);
router.post("/:id/stripe-refund", authorizeRoles("Admin"), refundStripePayment);
router.delete("/:id", authorizeRoles("Admin"), deleteInvoice);

export default router;
