import express from "express";
import {
  getInvoices,
  recordOfflinePayment,
  updateInvoice,
  cancelInvoice,
  refundInvoice,
  deleteUnpaidInvoice,
  createStripePaymentIntent,
  confirmStripePayment,
  handleStripeWebhook,
  downloadInvoicePDF,
  getBillingReports,
  duplicateInvoice,
} from "../controllers/invoiceController.js";
import { protect, restrictTo } from "../middleware/authMiddleware.js"; // Adjust path to your auth middleware

const router = express.Router();

// Stripe Webhook MUST come BEFORE express.json() parsing middleware if mounted here
// Make sure to pass express.raw({ type: "application/json" }) for webhook verification
router.post(
  "/webhook/stripe",
  express.raw({ type: "application/json" }),
  handleStripeWebhook
);

// Protect all routes below
router.use(protect);

// Analytics & Reports (Admin / Billing Staff)
router.get("/reports/billing", restrictTo("admin", "billing"), getBillingReports);

// Main Invoice CRUD
router.get("/", getInvoices);
router.put("/:id", restrictTo("admin", "doctor", "billing"), updateInvoice);
router.delete("/:id", restrictTo("admin"), deleteUnpaidInvoice);

// Payment Actions
router.post("/:id/payment/offline", restrictTo("admin", "receptionist", "billing"), recordOfflinePayment);
router.post("/:id/payment/stripe-intent", createStripePaymentIntent);
router.post("/:id/payment/confirm-stripe", confirmStripePayment);

// Management Actions
router.post("/:id/cancel", restrictTo("admin", "billing"), cancelInvoice);
router.post("/:id/refund", restrictTo("admin", "billing"), refundInvoice);
router.post("/:id/duplicate", restrictTo("admin", "doctor", "billing"), duplicateInvoice);

// Document Generation
router.get("/:id/pdf", downloadInvoicePDF);

export default router;