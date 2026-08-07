import MedicalRecord from '../models/MedicalRecord.js';
import Appointment from '../models/Appointment.js';
import Doctor from '../models/Doctor.js';
import Patient from '../models/Patient.js';
import { createInvoiceForAppointment } from './invoiceController.js';

export const createMedicalRecord = async (req, res) => {
  try {
    // The schema field is `notes`. Older clients sent `clinicalNotes`, which
    // is not a schema path, so Mongoose silently dropped it — accept both.
    const { appointmentId, diagnosis, prescribedMedicines } = req.body;
    const notes = req.body.notes ?? req.body.clinicalNotes ?? '';

    if (!diagnosis || !String(diagnosis).trim()) {
      return res.status(400).json({ message: 'Diagnosis is required' });
    }

    const appointment = await Appointment.findById(appointmentId).populate('doctor');
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const userId = (req.user?.id || req.user?._id)?.toString();
    const userRole = (req.user?.role || '').toLowerCase();

    // Look up Doctor profile purely by linked User ID
    let doctorDoc = null;
    if (userId) {
      doctorDoc = await Doctor.findOne({ user: userId });
    }

    // Extract IDs securely
    const doctorDocId = doctorDoc?._id?.toString() ?? '';
    const apptDocId = appointment.doctor?._id ? appointment.doctor._id.toString() : (appointment.doctor?.toString() ?? '');
    const apptDocUserId = appointment.doctor?.user ? appointment.doctor.user.toString() : '';

    // SECURE AUTHORIZATION CHECK
    const isAdmin = userRole === 'admin' || userRole === 'administrator';
    const isDoctorByDocId = doctorDocId && doctorDocId === apptDocId;
    const isDoctorByUserId = apptDocUserId && apptDocUserId === userId;

    const isAssignedDoctor = isDoctorByDocId || isDoctorByUserId;

    if (!isAdmin && !isAssignedDoctor) {
      return res.status(403).json({
        message: 'Not authorized: Only the assigned doctor or an Admin can create medical records for this appointment.',
      });
    }

    // One visit, one record.
    const existing = await MedicalRecord.findOne({ appointment: appointmentId }).lean();
    if (existing) {
      return res.status(409).json({
        message: 'A medical record already exists for this appointment',
      });
    }

    // Drop blank rows, then reject half-filled ones. Without this a medicine
    // with a name but no dosage throws a ValidationError the user sees as
    // "Server error" instead of being told what to fix.
    const medicines = (prescribedMedicines || []).filter((med) =>
      String(med?.name || '').trim()
    );

    const incomplete = medicines.find(
      (med) => !String(med.dosage || '').trim() || !String(med.duration || '').trim()
    );

    if (incomplete) {
      return res.status(400).json({
        message: `Medicine "${incomplete.name}" needs both a dosage and a duration`,
      });
    }

    const medicalRecord = await MedicalRecord.create({
      appointment: appointmentId,
      patient: appointment.patient?._id || appointment.patient,
      doctor: doctorDoc?._id || appointment.doctor?._id || appointment.doctor,
      diagnosis,
      prescribedMedicines: medicines,
      notes,
      recordDate: new Date(),
    });

    // Update appointment status to COMPLETED
    appointment.status = 'completed';
    await appointment.save();

    // Auto-generate the invoice for this completed visit. It reads the
    // patient, doctor and consultation fee from the appointment itself.
    await createInvoiceForAppointment(appointment._id);

    return res.status(201).json({
      success: true,
      message: 'Medical record added and invoice generated successfully',
      data: medicalRecord,
    });
  } catch (error) {
    // Bad input is the user's problem to fix, not a server fault.
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: `Server error: ${error.message}` });
  }
};

export const getMedicalRecords = async (req, res) => {
  try {
    const userId = (req.user?.id || req.user?._id)?.toString();
    const userRole = (req.user?.role || '').toLowerCase();

    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized: Missing user context' });
    }

    let query = {};

    // 1. ADMIN ACCESS
    if (userRole === 'admin' || userRole === 'administrator') {
      if (req.query.patientId) {
        const patientDoc = await Patient.findOne({
          $or: [{ _id: req.query.patientId }, { user: req.query.patientId }]
        });
        query = { patient: patientDoc ? patientDoc._id : req.query.patientId };
      }
    } 
    // 2. PATIENT ACCESS (Strict IDOR Protection)
    else if (userRole.includes('patient')) {
      const patientDoc = await Patient.findOne({ user: userId });
      if (!patientDoc) {
        return res.status(404).json({ message: 'Patient profile not found' });
      }

      // If passing a patientId in query, prevent viewing another patient's data
      if (req.query.patientId) {
        const requestedId = req.query.patientId.toString();
        const patientProfileId = patientDoc._id.toString();
        const patientUserId = patientDoc.user?.toString();

        if (requestedId !== patientProfileId && requestedId !== patientUserId) {
          return res.status(403).json({ message: 'Forbidden: You cannot access medical records for another patient' });
        }
      }

      query = { patient: patientDoc._id };
    } 
    // 3. DOCTOR ACCESS
    else if (userRole.includes('doctor')) {
      const doctorDoc = await Doctor.findOne({ user: userId });
      if (!doctorDoc) {
        return res.status(404).json({ message: 'Doctor profile not found' });
      }

      if (req.query.patientId) {
        const patientDoc = await Patient.findOne({
          $or: [{ _id: req.query.patientId }, { user: req.query.patientId }]
        });
        query = { patient: patientDoc ? patientDoc._id : req.query.patientId, doctor: doctorDoc._id };
      } else {
        query = { doctor: doctorDoc._id };
      }
    } 
    // FAIL-CLOSED DEFAULT
    else {
      return res.status(403).json({ message: 'Access denied: Unrecognized role' });
    }

    const records = await MedicalRecord.find(query)
      .populate('patient', 'name email contact medicalHistory gender age')
      .populate('doctor', 'name specialization department')
      .populate('appointment', 'date timeSlot reason status')
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, data: records });
  } catch (error) {
    return res.status(500).json({ message: `Server error: ${error.message}` });
  }
};