import express from "express";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import { getAuditLogs } from "../controllers/auditLogController.js";

const router = express.Router();


router.get("/", protect, authorizeRoles("Admin"), getAuditLogs);

export default router;
