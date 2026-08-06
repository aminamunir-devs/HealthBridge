import express from "express";
import { getAuditLogs } from "../controllers/auditLogController.js";
import { protect, restrictTo } from "../middleware/authMiddleware.js";

const router = express.Router();

// Protect all audit log routes with authentication
router.use(protect);

/**
 * GET /api/audit-logs
 * Restricted to Admin and Billing staff
 */
router.get("/", restrictTo("admin", "billing"), getAuditLogs);

export default router;