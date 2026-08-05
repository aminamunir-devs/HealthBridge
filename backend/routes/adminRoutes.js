import express from "express";
import { getDashboardStats } from "../controllers/adminController.js";

import { protect, authorizeRoles } from "../middleware/authMiddleware.js"; 

const router = express.Router();


router.get(
  "/dashboard-stats", 
  protect, 
  authorizeRoles("admin", "administrator"), 
  getDashboardStats
);

export default router;