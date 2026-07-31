import {
  getPatients,
  getPatientById,
  createPatient,
  updatePatient,
  deletePatient,
} from "../controllers/patientController.js";
import express from "express";

import {protect} from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

const router=express.Router();

router.use(protect);
router.use(authorizeRoles("Admin","Doctor"));


router.get("/",getPatients);
router.get("/:id",getPatientById);
router.post("/",createPatient);
router.put("/:id",updatePatient);
router.delete("/:id",deletePatient);

export default router;