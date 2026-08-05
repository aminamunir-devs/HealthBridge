<<<<<<< Updated upstream
import dotenv from "dotenv";
dotenv.config(); // 👈 Must run before importing db.js so process.env is ready!
=======
// Load environment variables BEFORE any other imports run
import "dotenv/config";
>>>>>>> Stashed changes

import express from "express";
import cors from "cors";
import connectDB from "./config/db.js";

// Routes
import authRoutes from "./routes/authRoutes.js";
import patientRoutes from "./routes/patientRoutes.js";
import doctorRoutes from "./routes/doctorRoutes.js";
import appointmentRoutes from "./routes/appointmentRoutes.js";
import medicalRecordRoutes from "./routes/medicalRecordRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js";
<<<<<<< Updated upstream
=======
import adminRoutes from "./routes/adminRoutes.js";
>>>>>>> Stashed changes

// Connect Database
connectDB();

const app = express();

// 1. Global Middleware
app.use(cors());

// 2. Raw Body Parser for Stripe Webhooks BEFORE express.json()
// (Ensures the webhook signature validation works smoothly)
app.use("/api/invoices/webhook", express.raw({ type: "application/json" }));

// 3. Standard Body Parser for all other endpoints
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 4. API Routes
app.use("/api/auth", authRoutes);
app.use("/api/patients", patientRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/medical-records", medicalRecordRoutes);
<<<<<<< Updated upstream
app.use("/api/invoices", invoiceRoutes); // 👈 Fixed path with leading slash
=======
app.use("/api/invoices", invoiceRoutes);
app.use("/api/admin", adminRoutes);
>>>>>>> Stashed changes

// Healthcheck Endpoint
app.get("/", (req, res) => {
  res.status(200).json({ success: true, message: "HealthBridge API is operational" });
});

// 5. 404 Handler for Undefined Routes
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// 6. Global Centralized Error Handler
app.use((err, req, res, next) => {
  console.error("🔥 Global Error Handler:", err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running in ${process.env.NODE_ENV || "development"} mode on port ${PORT}`);
});