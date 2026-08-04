import mongoose from "mongoose";
import Invoice from "../models/Invoice.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import Appointment from "../models/Appointment.js";

export const createInvoiceForAppointment = async (appointmentId, patientId, doctorId, amount = 100) => {
  try {
    const existing = await Invoice.findOne({ appointment: appointmentId });
    if (existing) return existing;

    const rawDoctorId = (doctorId?._id || doctorId)?.toString();
    const rawPatientId = (patientId?._id || patientId)?.toString();

    if (!rawDoctorId || !rawPatientId) {
      console.error("Skipping invoice creation: Missing raw doctor or patient ID");
      return null;
    }

    const docObjId = mongoose.Types.ObjectId.isValid(rawDoctorId) 
      ? new mongoose.Types.ObjectId(rawDoctorId) 
      : rawDoctorId;
    const patObjId = mongoose.Types.ObjectId.isValid(rawPatientId) 
      ? new mongoose.Types.ObjectId(rawPatientId) 
      : rawPatientId;

    let resolvedDoctorId = docObjId;
    let doctorDoc = await Doctor.findById(docObjId);
    if (!doctorDoc) {
      doctorDoc = await Doctor.findOne({ user: docObjId });
      if (doctorDoc) resolvedDoctorId = doctorDoc._id;
    }

    let resolvedPatientId = patObjId;
    let patientDoc = await Patient.findById(patObjId);
    if (!patientDoc) {
      patientDoc = await Patient.findOne({ user: patObjId });
      if (patientDoc) resolvedPatientId = patientDoc._id;
    }

    if (!resolvedDoctorId || !resolvedPatientId) {
      console.error("Skipping invoice creation: Missing valid doctor or patient profile ID", {
        doctor: resolvedDoctorId,
        patient: resolvedPatientId
      });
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

    console.log(`Invoice successfully generated for Appointment ID: ${appointmentId}`);
    return invoice;
  } catch (error) {
    console.error("Error generating invoice:", error.message);
  }
};

export const getInvoices = async (req, res) => {
  try {
    const rawUserId = (req.user?.id || req.user?._id)?.toString();
    const userRole = (req.user?.role || "").toLowerCase();

    // 1. AUTO-SYNC: Sync completed appointments to ensure invoices exist
    const completedAppointments = await Appointment.find({ status: 'completed' });
    for (const appt of completedAppointments) {
      const existingInvoice = await Invoice.findOne({ appointment: appt._id });
      if (!existingInvoice) {
        await createInvoiceForAppointment(appt._id, appt.patient, appt.doctor);
      }
    }

    // 2. Fetch all invoices with populated details
    let invoices = await Invoice.find({})
      .populate("patient", "name email contact user")
      .populate("doctor", "name specialization department user")
      .populate("appointment", "date timeSlot reason")
      .sort({ createdAt: -1 });

    // ⚡ OVERRIDE: Admin gets all
    if (!userRole || userRole === "admin" || userRole === "administrator") {
      return res.status(200).json({ success: true, data: invoices });
    }

    const userObjId = mongoose.Types.ObjectId.isValid(rawUserId)
      ? new mongoose.Types.ObjectId(rawUserId)
      : rawUserId;

    // 3. Filter invoices for Patient
    if (userRole.includes("patient")) {
      const cleanReqName = (req.user?.name || "")
        .replace(/\s*\(Patient\)/i, '')
        .trim();

      // Find Patient profile by User ID, Email, or Name
      const patientDocs = await Patient.find({
        $or: [
          { user: userObjId },
          { _id: userObjId },
          ...(req.user?.email ? [{ email: req.user.email }] : []),
          ...(cleanReqName ? [{ name: new RegExp(cleanReqName, "i") }] : [])
        ]
      });

      // Also gather appointment-based patient IDs linked to this user
      const userAppointments = await Appointment.find({
        $or: [{ patient: userObjId }, { patient: { $in: patientDocs.map(p => p._id) } }]
      });

      const knownPatientIds = new Set([
        rawUserId,
        ...patientDocs.map(p => p._id.toString()),
        ...patientDocs.filter(p => p.user).map(p => p.user.toString()),
        ...userAppointments.map(a => a.patient.toString())
      ]);

      const patientEmail = (req.user?.email || "").toLowerCase();
      const loggedInName = cleanReqName.toLowerCase();

      invoices = invoices.filter((inv) => {
        if (!inv.patient) return false;

        const invPatId = inv.patient?._id?.toString() || inv.patient?.toString();
        const invPatUserId = inv.patient?.user?.toString();
        const invPatEmail = (inv.patient?.email || "").toLowerCase();
        const invPatName = (inv.patient?.name || "").toLowerCase();

        const matchId = knownPatientIds.has(invPatId) || (invPatUserId && knownPatientIds.has(invPatUserId));
        const matchEmail = Boolean(patientEmail && invPatEmail && invPatEmail === patientEmail);
        const matchName = Boolean(
          loggedInName && invPatName && (invPatName.includes(loggedInName) || loggedInName.includes(invPatName))
        );

        return matchId || matchEmail || matchName;
      });

    } else if (userRole.includes("doctor")) {
      const cleanReqDoctorName = (req.user?.name || "")
        .replace(/\s*\(Doctor\)/i, '')
        .trim();

      const doctorDocs = await Doctor.find({
        $or: [
          { user: userObjId },
          { _id: userObjId },
          ...(req.user?.email ? [{ email: req.user.email }] : []),
          ...(cleanReqDoctorName ? [{ name: new RegExp(cleanReqDoctorName, "i") }] : [])
        ]
      });

      const knownDoctorIds = new Set([
        rawUserId,
        ...doctorDocs.map(d => d._id.toString()),
        ...doctorDocs.filter(d => d.user).map(d => d.user.toString())
      ]);

      const loggedInDoctorName = cleanReqDoctorName.toLowerCase();

      invoices = invoices.filter((inv) => {
        if (!inv.doctor) return false;

        const invDocId = inv.doctor?._id?.toString() || inv.doctor?.toString();
        const invDocUserId = inv.doctor?.user?.toString();
        const invDocName = (inv.doctor?.name || "").toLowerCase();

        const matchId = knownDoctorIds.has(invDocId) || (invDocUserId && knownDoctorIds.has(invDocUserId));
        const matchName = Boolean(
          loggedInDoctorName && invDocName && (invDocName.includes(loggedInDoctorName) || loggedInDoctorName.includes(invDocName))
        );

        return matchId || matchName;
      });
    }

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

    const invoice = await Invoice.findById(id);
    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found" });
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