import MedicalRecord from '../models/MedicalRecord.js';
import Appointment from '../models/Appointment.js';
import Patient from '../models/Patient.js';
import Doctor from '../models/Doctor.js';

export const createMedicalRecord = async (req, res) => {
  try {
    const { appointmentId, diagnosis, prescription, notes } = req.body;

    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }


    if (req.user.role === 'Doctor') {
      const doctorDoc = await Doctor.findOne({ user: req.user._id });
      if (!doctorDoc || appointment.doctor.toString() !== doctorDoc._id.toString()) {
        return res.status(403).json({
          message: 'Not authorized to create medical records for this appointment',
        });
      }
    }

    const record = await MedicalRecord.create({
      appointment: appointmentId,
      patient: appointment.patient,
      doctor: appointment.doctor,
      diagnosis,
      prescription,
      notes,
    });

   
    appointment.status = 'completed';
    await appointment.save();

    const populatedRecord = await MedicalRecord.findById(record._id)
      .populate('patient', 'name email contact')
      .populate('doctor', 'name specialization department')
      .populate('appointment', 'date timeSlot reason');

    return res.status(201).json({ success: true, data: populatedRecord });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Error creating medical record' });
  }
};

export const getMedicalRecords = async (req, res) => {
  try {
    let query = {};

    
    if (req.user.role === 'Patient') {
      const patientDoc = await Patient.findOne({ user: req.user._id });
      query = { patient: patientDoc ? patientDoc._id : null };
    } else if (req.user.role === 'Doctor') {
      const doctorDoc = await Doctor.findOne({ user: req.user._id });
      query = { doctor: doctorDoc ? doctorDoc._id : null };
    }

    const records = await MedicalRecord.find(query)
      .populate('patient', 'name email contact')
      .populate('doctor', 'name specialization department')
      .populate('appointment', 'date timeSlot reason')
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, data: records });
  } catch (error) {
    return res.status(500).json({ message: `Server error: ${error.message}` });
  }
};