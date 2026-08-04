import MedicalRecord from '../models/MedicalRecord.js';
import Appointment from '../models/Appointment.js';
import Doctor from '../models/Doctor.js';
import Patient from '../models/Patient.js';
import { createInvoiceForAppointment } from './invoiceController.js';

export const createMedicalRecord = async (req, res) => {
  try {
    const { appointmentId, diagnosis, prescribedMedicines, clinicalNotes } = req.body;

    const appointment = await Appointment.findById(appointmentId).populate('doctor');
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    // 1. Get logged-in user ID safely (handles both req.user.id AND req.user._id)
    const userId = (req.user?.id || req.user?._id)?.toString();

    // 2. Look up Doctor profile for logged-in user
    let doctorDoc = null;
    if (userId) {
      doctorDoc = await Doctor.findOne({
        $or: [
          { user: userId },
          { _id: userId }
        ]
      });

      // Fallback lookup by email if schema wasn't populated earlier
      if (!doctorDoc && req.user?.role === 'Doctor' && req.user?.email) {
        doctorDoc = await Doctor.findOne({ email: req.user.email });
        if (doctorDoc) {
          doctorDoc.user = userId;
          await doctorDoc.save();
        }
      }
    }

    // 3. Extract IDs securely
    const doctorDocId = doctorDoc?._id?.toString() ?? '';
    const apptDocId = appointment.doctor?._id ? appointment.doctor._id.toString() : (appointment.doctor?.toString() ?? '');
    const apptDocUserId = appointment.doctor?.user ? appointment.doctor.user.toString() : '';
    const apptDocName = appointment.doctor?.name ? appointment.doctor.name.toLowerCase() : String(appointment.doctor || '').toLowerCase();
    const currentUserName = req.user?.name ? req.user.name.toLowerCase() : '';

    // 4. SECURE AUTHORIZATION CHECK
    const isAdmin = req.user?.role === 'Admin';
    const isDoctorByDocId = doctorDocId && doctorDocId === apptDocId;
    const isDoctorByUserId = apptDocUserId && apptDocUserId === userId;
    const isDoctorByDirectUserMatch = apptDocId && apptDocId === userId;
    const isDoctorByNameMatch = currentUserName && apptDocName && apptDocName.includes(currentUserName);

    const isAssignedDoctor = isDoctorByDocId || isDoctorByUserId || isDoctorByDirectUserMatch || isDoctorByNameMatch;

    if (!isAdmin && !isAssignedDoctor) {
      return res.status(403).json({
        message: 'Not authorized: Only the assigned doctor or an Admin can create medical records for this appointment.',
      });
    }

    // 5. Create Medical Record
    const medicalRecord = await MedicalRecord.create({
      appointment: appointmentId,
      patient: appointment.patient?._id || appointment.patient,
      doctor: doctorDoc?._id || appointment.doctor,
      diagnosis,
      prescribedMedicines,
      clinicalNotes,
    });

    // 6. Update appointment status to COMPLETED
    appointment.status = 'completed';
    await appointment.save();

    // 7. Auto-generate invoice
    await createInvoiceForAppointment(appointment._id, appointment.patient, appointment.doctor);

    return res.status(201).json({
      success: true,
      message: 'Medical record added and invoice generated successfully',
      data: medicalRecord,
    });
  } catch (error) {
    return res.status(500).json({ message: `Server error: ${error.message}` });
  }
};

export const getMedicalRecords = async (req, res) => {
  try {
    let query = {};
    const userId = req.user?.id || req.user?._id;

    // 1. If patientId is requested in URL params e.g. /api/medical-records?patientId=...
    if (req.query.patientId) {
      const patientDoc = await Patient.findOne({
        $or: [{ _id: req.query.patientId }, { user: req.query.patientId }]
      });
      query = { patient: patientDoc ? patientDoc._id : req.query.patientId };
    } 
    // 2. Default query based on role
    else if (req.user?.role === 'Patient') {
      const patientDoc = await Patient.findOne({
        $or: [{ user: userId }, { _id: userId }]
      });
      query = { patient: patientDoc ? patientDoc._id : null };
    } else if (req.user?.role === 'Doctor') {
      let doctorDoc = await Doctor.findOne({
        $or: [{ user: userId }, { _id: userId }]
      });
      if (!doctorDoc && req.user?.email) {
        doctorDoc = await Doctor.findOne({ email: req.user.email });
      }
      query = { doctor: doctorDoc ? doctorDoc._id : null };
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