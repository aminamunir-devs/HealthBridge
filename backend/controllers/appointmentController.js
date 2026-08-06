import Appointment from '../models/Appointment.js';
import Notification from '../models/Notification.js';
import Patient from '../models/Patient.js';
import Doctor from '../models/Doctor.js';
import User from '../models/User.js';
import { sendEmail } from '../utils/sendEmail.js';
import { escapeRegex } from '../utils/helpers.js';

// Helper to reliably find a valid User or Fallback Recipient ID
const resolveRecipientId = async (personDoc) => {
  if (!personDoc) return null;

  // 1. Check if user reference exists directly on model
  let recipientId = personDoc.user?._id || personDoc.user;

  // 2. If no direct user reference, lookup by email in User collection
  if (!recipientId && personDoc.email) {
    const matchedUser = await User.findOne({ email: personDoc.email });
    if (matchedUser) recipientId = matchedUser._id;
  }

  // 3. Fallback to document ID itself
  return recipientId || personDoc._id;
};

// CREATE APPOINTMENT
export const createAppointment = async (req, res) => {
  try {
    const { patientId, doctorId, date, timeSlot, reason } = req.body;

    // Check slot availability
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

    // Save Appointment
    const appointment = await Appointment.create({
      patient: patientId,
      doctor: doctorId,
      date,
      timeSlot,
      reason: reason || '',
      status: 'pending',
    });

    const populatedAppointment = await Appointment.findById(appointment._id)
      .populate('patient', 'name email contact user')
      .populate('doctor', 'name specialization department user email');

    // Handle Notifications & Email safely
    try {
      const patient = populatedAppointment.patient;
      const doctor = populatedAppointment.doctor;

      // 1. Notify Patient
      if (patient) {
        const patientRecipientId = await resolveRecipientId(patient);

        if (patientRecipientId) {
          await Notification.create({
            recipient: patientRecipientId,
            title: 'Appointment Booked',
            message: `Your appointment with Dr. ${doctor?.name || 'Doctor'} on ${date} at ${timeSlot} has been scheduled.`,
            type: 'booking',
          });
        }

        // Email to Patient
        if (patient.email) {
          sendEmail({
            to: patient.email,
            subject: 'Appointment Scheduled - HealthBridge',
            html: `
              <h2>Appointment Booked Successfully</h2>
              <p>Dear <strong>${patient.name}</strong>,</p>
              <p>Your appointment has been successfully scheduled.</p>
              <ul>
                <li><strong>Doctor:</strong> Dr. ${doctor?.name || 'N/A'}</li>
                <li><strong>Date:</strong> ${date}</li>
                <li><strong>Time Slot:</strong> ${timeSlot}</li>
                <li><strong>Reason:</strong> ${reason || 'N/A'}</li>
              </ul>
            `,
          });
        }
      }

      // 2. Notify Doctor
      if (doctor) {
        const doctorRecipientId = await resolveRecipientId(doctor);

        if (doctorRecipientId) {
          await Notification.create({
            recipient: doctorRecipientId,
            title: 'New Appointment Scheduled',
            message: `New appointment booked with ${patient?.name || 'a patient'} on ${date} at ${timeSlot}.`,
            type: 'booking',
          });
        }
      }
    } catch (notifErr) {
      console.error('Non-fatal error creating notifications:', notifErr.message);
    }

    return res.status(201).json(populatedAppointment);

  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        message: 'This time slot is already booked for the selected doctor.',
      });
    }
    return res.status(500).json({ message: error.message || 'Error booking appointment' });
  }
};

// GET ALL APPOINTMENTS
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

// UPDATE APPOINTMENT STATUS / DATE / TIME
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
      .populate('patient', 'name email contact user')
      .populate('doctor', 'name specialization department user email');

    // Handle Notification Update safely
    try {
      const patient = updated.patient;
      const doctor = updated.doctor;

      if (patient && status) {
        const patientRecipientId = await resolveRecipientId(patient);
        const isCancelled = status === 'cancelled';
        const title = isCancelled ? 'Appointment Cancelled' : `Appointment ${status.toUpperCase()}`;
        const message = `Your appointment with Dr. ${doctor?.name || 'Doctor'} on ${updated.date} is now ${status}.`;

        if (patientRecipientId) {
          await Notification.create({
            recipient: patientRecipientId,
            title,
            message,
            type: isCancelled ? 'cancellation' : 'status_change',
          });
        }

        if (patient.email) {
          sendEmail({
            to: patient.email,
            subject: `${title} - HealthBridge`,
            html: `
              <h2>${title}</h2>
              <p>Dear <strong>${patient.name}</strong>,</p>
              <p>${message}</p>
            `,
          });
        }
      }

      // Notify Doctor if appointment was updated/cancelled
      if (doctor && status) {
        const doctorRecipientId = await resolveRecipientId(doctor);
        if (doctorRecipientId) {
          await Notification.create({
            recipient: doctorRecipientId,
            title: `Appointment ${status.toUpperCase()}`,
            message: `Appointment with ${patient?.name || 'Patient'} on ${updated.date} is now ${status}.`,
            type: status === 'cancelled' ? 'cancellation' : 'status_change',
          });
        }
      }
    } catch (notifErr) {
      console.error('Non-fatal error updating notification:', notifErr.message);
    }

    res.json(updated);
  } catch (error) {
    res.status(400).json({ message: error.message || 'Failed to update appointment' });
  }
};
