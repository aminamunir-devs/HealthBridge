import mongoose from "mongoose";
import Invoice from "../models/Invoice.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import Appointment from "../models/Appointment.js";

// Helper function to safely escape special characters in user input for RegExp
const escapeRegex = (string) => {
  return string ? string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : "";
};

export const createInvoiceForAppointment = async (appointmentId, patientId, doctorId, amount = 100) => {
  try {
    // Atomic upsert / check to prevent duplicate race conditions
    const existing = await Invoice.findOne({ appointment: appointmentId });
    if (existing) return existing;

    const rawDoctorId = (doctorId?._id || doctorId)?.toString();
    const rawPatientId = (patientId?._id || patientId)?.toString();

    if (!rawDoctorId || !rawPatientId) {
      console.error("Skipping invoice creation: Missing raw doctor or patient ID");
      return null;
    }

    let resolvedDoctorId = mongoose.Types.ObjectId.isValid(rawDoctorId) ? new mongoose.Types.ObjectId(rawDoctorId) : null;
    let resolvedPatientId = mongoose.Types.ObjectId.isValid(rawPatientId) ? new mongoose.Types.ObjectId(rawPatientId) : null;

    if (!resolvedDoctorId) {
      const doctorDoc = await Doctor.findOne({ user: rawDoctorId });
      if (doctorDoc) resolvedDoctorId = doctorDoc._id;
    }

    if (!resolvedPatientId) {
      const patientDoc = await Patient.findOne({ user: rawPatientId });
      if (patientDoc) resolvedPatientId = patientDoc._id;
    }

    if (!resolvedDoctorId || !resolvedPatientId) {
      console.error("Skipping invoice creation: Missing valid doctor or patient profile ID");
      return null;
    }

    const invoice = await Invoice.create({
      appointment: appointmentId,
      patient: resolvedPatientId,
      doctor: resolvedDoctorId,
      amount,
      subtotal: amount,
      items: [{ description: "General Medical Consultation & Examination", amount }],
    });

    return invoice;
  } catch (error) {
    console.error("Error generating invoice:", error.message);
    return null; // 6. Explicitly return null on failure
  }
};

export const getInvoices = async (req, res) => {
  try {
    const rawUserId = (req.user?.id || req.user?._id)?.toString();
    const userRole = (req.user?.role || "").toLowerCase();

    if (!rawUserId) {
      return res.status(401).json({ message: "Unauthorized: Missing user context" });
    }

    const userObjId = mongoose.Types.ObjectId.isValid(rawUserId)
      ? new mongoose.Types.ObjectId(rawUserId)
      : null;

    // Build the database query dynamically rather than pulling everything into memory
    let query = {};

    // 1. FAIL-CLOSED AUTHORIZATION
    if (userRole === "admin" || userRole === "administrator") {
      query = {}; // Admin sees all
    } else if (userRole.includes("patient")) {
      const cleanReqName = (req.user?.name || "").replace(/\s*\(Patient\)/i, '').trim();
      const safeNameRegex = cleanReqName ? new RegExp(`^${escapeRegex(cleanReqName)}$`, "i") : null;

      // Find linked patient profiles
      const patientDocs = await Patient.find({
        $or: [
          ...(userObjId ? [{ user: userObjId }, { _id: userObjId }] : []),
          ...(req.user?.email ? [{ email: req.user.email }] : []),
          ...(safeNameRegex ? [{ name: safeNameRegex }] : [])
        ]
      }).select("_id");

      const patientIds = patientDocs.map(p => p._id);
      if (userObjId) patientIds.push(userObjId);

      // Strict ID-based DB query
      query = { patient: { $in: patientIds } };

    } else if (userRole.includes("doctor")) {
      const cleanReqDoctorName = (req.user?.name || "").replace(/\s*\(Doctor\)/i, '').trim();
      const safeDoctorNameRegex = cleanReqDoctorName ? new RegExp(`^${escapeRegex(cleanReqDoctorName)}$`, "i") : null;

      const doctorDocs = await Doctor.find({
        $or: [
          ...(userObjId ? [{ user: userObjId }, { _id: userObjId }] : []),
          ...(req.user?.email ? [{ email: req.user.email }] : []),
          ...(safeDoctorNameRegex ? [{ name: safeDoctorNameRegex }] : [])
        ]
      }).select("_id");

      const doctorIds = doctorDocs.map(d => d._id);
      if (userObjId) doctorIds.push(userObjId);

      query = { doctor: { $in: doctorIds } };

    } else {
      // 🚨 FAIL-CLOSED DEFAULT: Unrecognized or missing roles get ZERO data
      return res.status(403).json({ message: "Access denied: Unrecognized role" });
    }

    // 4. Clean GET endpoint without side effects / DB writes inside handler
    const invoices = await Invoice.find(query)
      .populate("patient", "name email contact user")
      .populate("doctor", "name specialization department user")
      .populate("appointment", "date timeSlot reason")
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, data: invoices });
  } catch (error) {
    console.error("Error fetching invoices:", error);
    return res.status(500).json({ message: `Server error: ${error.message}` });
  }
};

export const payInvoice = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentMethod = "Credit Card" } = req.body;
    const rawUserId = (req.user?.id || req.user?._id)?.toString();
    const userRole = (req.user?.role || "").toLowerCase();

    const invoice = await Invoice.findById(id).populate("patient").populate("doctor");
    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found" });
    }

    // 3. Check state: Reject if already paid
    if (invoice.status === "paid") {
      return res.status(400).json({ message: "Invoice is already paid" });
    }

    // 3. Check ownership / authorization
    const isPatientOwner = invoice.patient?.user?.toString() === rawUserId || invoice.patient?._id?.toString() === rawUserId;
    const isDoctorOwner = invoice.doctor?.user?.toString() === rawUserId || invoice.doctor?._id?.toString() === rawUserId;
    const isAdmin = userRole === "admin" || userRole === "administrator";

    if (!isAdmin && !isPatientOwner && !isDoctorOwner) {
      return res.status(403).json({ message: "Not authorized to pay or update this invoice" });
    }

    invoice.status = "paid";
    invoice.paymentMethod = paymentMethod;
    invoice.paymentDate = new Date();

    await invoice.save();

    return res.status(200).json({
      success: true,
      message: "Invoice marked as paid successfully",
      data: invoice,
    });
  } catch (error) {
    return res.status(500).json({ message: `Server error: ${error.message}` });
  }
};