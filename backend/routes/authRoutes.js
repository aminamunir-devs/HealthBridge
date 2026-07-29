import {
  registerUser,
  loginUser,
  getMe,
} from "../controllers/authController.js";
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import loginLimiter from "../middleware/rateLimiter.js";

const router = express.Router();

router.post("/register", registerUser);
router.post("/login",loginLimiter, loginUser);

router.get("/admin-only", protect, authorizeRoles("Admin"), (req, res) => {
  res.json({ message: "Welcome Admin! Access granted." });
});

router.get("/doctor-only", protect, authorizeRoles("Doctor"), (req, res) => {
  res.json({ message: "Welcome Doctor! Access granted." });
});

router.get("/me", protect, getMe);

export default router;
