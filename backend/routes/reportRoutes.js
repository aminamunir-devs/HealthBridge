import express from "express";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import { getBillingReports } from "../controllers/reportController.js";

const router = express.Router();


router.get("/billing", protect, authorizeRoles("Admin"), getBillingReports);

export default router;
