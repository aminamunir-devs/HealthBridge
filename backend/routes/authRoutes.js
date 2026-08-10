import express from "express";
import { loginUser, registerUserByAdmin, getMe } from "../controllers/authController.js";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import loginLimiter from "../middleware/rateLimiter.js";

const router = express.Router();


router.post("/register", protect, authorizeRoles("Admin"), registerUserByAdmin);

router.post("/login", loginLimiter, loginUser);

router.get("/me", protect, getMe);

export default router;
