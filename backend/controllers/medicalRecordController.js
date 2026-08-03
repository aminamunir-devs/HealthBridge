import MedicalRecord from '../models/MedicalRecord.js';
import Appointment from '../models/Appointment.js';

export const createMedicalRecord =async(req ,res)=>{
    try{
const { appointmentId, patientId, doctorId, diagnosis, prescribedMedicines, notes } = req.body;

    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ message: 'Linked appointment not found.' });
    }

    const record = await MedicalRecord.create({
      appointment: appointmentId,
      patient: patientId || appointment.patient,
      doctor: doctorId || appointment.doctor,
      diagnosis,
      prescribedMedicines: Array.isArray(prescribedMedicines) ? prescribedMedicines : [],
      notes,
    });
appointment.status = 'completed',
await appointment.save();

const populatedRecord = await MedicalRecord.findById(record._id)
      .populate('patient', 'name email contact')
      .populate('doctor', 'name specialization department')
      .populate('appointment');

    res.status(201).json(populatedRecord);

} 
 catch(error){
    res.status(400).json({ message: error.message || 'Error creating medical record' });
}
    }

export const getMedicalRecords = async (req, res) => {
  try {
    const { patientId, doctorId } = req.query;
    let query = {};

    if (patientId) query.patient = patientId;
    if (doctorId) query.doctor = doctorId;

    const records = await MedicalRecord.find(query)
      .populate('patient', 'name email contact')
      .populate('doctor', 'name specialization department')
      .populate('appointment')
      .sort({ recordDate: -1 });

    res.json(records);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching medical records' });
  }
};

