import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  getInvoices,
  getInvoiceById,
  cancelInvoice,
  payOffline,
} from "../controllers/invoiceController.js";

const router = express.Router();

router.get("/", protect, getInvoices);
router.get("/:id", protect, getInvoiceById);
router.put("/:id/cancel", protect, cancelInvoice);
router.post("/:id/payment/offline", protect, payOffline);

export default router;