import Appointment from '../models/Appointment.js';

// @desc    Book a new appointment (Preventing double-booking)
// @route   POST /api/appointments
export const createAppointment = async (req, res) => {
  try {
    const { patientId, doctorId, date, timeSlot, reason } = req.body;

    // Check for existing non-cancelled appointment at the same slot
    const existing = await Appointment.findOne({
      doctor: doctorId,
      date,
      timeSlot,
      status: { $ne: 'cancelled' },
    });

    if (existing) {
      return res.status(400).json({
        message: 'This time slot is already booked for the selected doctor.',
      });
    }

    const appointment = await Appointment.create({
      patient: patientId,
      doctor: doctorId,
      date,
      timeSlot,
      reason,
      status: 'pending',
    });

    const populatedAppointment = await Appointment.findById(appointment._id)
      .populate('patient', 'name email contact')
      .populate('doctor', 'name specialization department');

    res.status(201).json(populatedAppointment);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        message: 'This time slot is already booked for the selected doctor.',
      });
    }
    res.status(500).json({ message: error.message || 'Error booking appointment' });
  }
};

// @desc    Get all appointments (Filterable by doctor, patient, or status)
// @route   GET /api/appointments
export const getAppointments = async (req, res) => {
  try {
    const { doctorId, patientId, status } = req.query;
    let query = {};

    if (doctorId) query.doctor = doctorId;
    if (patientId) query.patient = patientId;
    if (status) query.status = status;

    const appointments = await Appointment.find(query)
      .populate('patient', 'name email contact')
      .populate('doctor', 'name specialization department')
      .sort({ date: 1, timeSlot: 1 });

    res.json(appointments);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching appointments' });
  }
};

// @desc    Update appointment status (approve, reschedule, cancel, complete)
// @route   PUT /api/appointments/:id/status
export const updateAppointmentStatus = async (req, res) => {
  try {
    const { status, date, timeSlot } = req.body;

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    if (status) appointment.status = status;
    if (date) appointment.date = date;
    if (timeSlot) appointment.timeSlot = timeSlot;

    await appointment.save();

    const updated = await Appointment.findById(appointment._id)
      .populate('patient', 'name email contact')
      .populate('doctor', 'name specialization department');

    res.json(updated);
  } catch (error) {
    res.status(400).json({ message: error.message || 'Failed to update appointment' });
  }
};
