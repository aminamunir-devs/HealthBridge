import Appointment from '../models/Appointment.js';
import { escapeRegex } from '../utils/helpers.js';


export const createAppointment = async (req, res) => {
  try {
    const { patientId, doctorId, date, timeSlot, reason } = req.body;

    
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


export const getAppointments = async (req, res) => {
  try {
    const { doctorId, patientId, status, search } = req.query;

   
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
    const skip = (page - 1) * limit;

    let query = {};

    if (doctorId) query.doctor = doctorId;
    if (patientId) query.patient = patientId;
    if (status) query.status = status;

    if (search) {
      const safeSearch = escapeRegex(search);
      query.$or = [
        { status: { $regex: safeSearch, $options: 'i' } },
        { reason: { $regex: safeSearch, $options: 'i' } },
        { timeSlot: { $regex: safeSearch, $options: 'i' } },
      ];
    }

  
    const total = await Appointment.countDocuments(query);
    const appointments = await Appointment.find(query)
      .populate('patient', 'name email contact')
      .populate('doctor', 'name specialization department')
      .sort({ date: 1, timeSlot: 1 })
      .skip(skip)
      .limit(limit);

   
    res.json({
      success: true,
      data: appointments,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching appointments' });
  }
};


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