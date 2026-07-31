import {
  registerUser,
  loginUser,
  getMe,
} from "../controllers/authController.js";
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import loginLimiter from "../middleware/rateLimiter.js";
import User from "../models/User.js";

const router = express.Router();

router.post("/register", registerUser);
router.post("/login",loginLimiter, loginUser);

router.get("/admin-only", protect, authorizeRoles("Admin"), (req, res) => {
  res.json({ message: "Welcome Admin! Access granted." });
});

router.get("/doctor-only", protect, authorizeRoles("Doctor"), (req, res) => {
  res.json({ message: "Welcome Doctor! Access granted." });
});

// GET /api/auth/doctors -> Returns all users with role 'Doctor'
router.get("/doctors", protect, async (req, res) => {
  try {
    const doctors = await User.find({ role: "Doctor" }).select("name email _id");
    res.status(200).json({ success: true, data: doctors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});
router.get("/me", protect, getMe);

export default router;
