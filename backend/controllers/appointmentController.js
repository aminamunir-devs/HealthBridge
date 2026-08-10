import mongoose from 'mongoose';
import Appointment from '../models/Appointment.js';
import Notification from '../models/Notification.js';
import Patient from '../models/Patient.js';
import Doctor from '../models/Doctor.js';
import User from '../models/User.js';
import { sendEmail } from '../utils/sendEmail.js';
import { escapeRegex, escapeHtml } from '../utils/helpers.js';
import { getPagination, buildPaginationMeta } from '../utils/pagination.js';
import {
  TIME_SLOTS,
  getSlotIndex,
  getTodayString,
  isValidDateString,
} from '../utils/timeSlots.js';


const resolveRecipient = async (personDoc) => {
  if (!personDoc) return null;

  
  const linkedUserId = personDoc.user?._id || personDoc.user;

  if (linkedUserId) {
    const user = await User.findById(linkedUserId).select('email name').lean();
    if (user) {
      return {
        id: user._id,
        email: user.email || null,
        name: personDoc.name || user.name,
      };
    }
  }

  
  if (personDoc.email) {
    const user = await User.findOne({ email: personDoc.email })
      .select('email name')
      .lean();
    if (user) {
      return {
        id: user._id,
        email: user.email || null,
        name: personDoc.name || user.name,
      };
    }
  }

  console.warn(
    `No User account linked to profile ${personDoc._id} — notification skipped.`
  );
  return null;
};

export const createAppointment = async (req, res) => {
  try {
    const { doctorId, date, timeSlot, reason } = req.body;
    const role = String(req.user?.role || '').toLowerCase();

   
    let patientId = req.body.patientId;

    if (role === 'patient') {
      const profile = await Patient.findOne({ user: req.user._id })
        .select('_id')
        .lean();

      if (!profile) {
        return res.status(403).json({ message: 'No patient profile found for your account.' });
      }

      patientId = profile._id;
    } else if (!patientId) {
      return res.status(400).json({ message: 'A patient must be selected.' });
    }

    if (!doctorId) {
      return res.status(400).json({ message: 'A doctor must be selected.' });
    }

    if (!isValidDateString(date)) {
      return res.status(400).json({ message: 'Date must be a valid YYYY-MM-DD date.' });
    }

  
    if (date < getTodayString()) {
      return res.status(400).json({ message: 'Cannot book an appointment in the past.' });
    }

    const slotIndex = getSlotIndex(timeSlot);
    if (slotIndex === -1) {
      return res.status(400).json({ message: 'That is not a valid time slot.' });
    }

    const doctorExists = await Doctor.exists({ _id: doctorId });
    if (!doctorExists) {
      return res.status(404).json({ message: 'Doctor not found.' });
    }

   
    const existing = await Appointment.findOne({
      doctor: doctorId,
      date,
      timeSlot,
      status: { $ne: 'cancelled' },
    });

    if (existing) {
      return res.status(409).json({
        message: 'This time slot is already booked for the selected doctor.',
      });
    }

    const appointment = await Appointment.create({
      patient: patientId,
      doctor: doctorId,
      date,
      timeSlot,
      slotIndex,
      reason: reason || '',
      status: 'pending',
    });

    const populatedAppointment = await Appointment.findById(appointment._id)
      .populate('patient', 'name email contact user')
      .populate('doctor', 'name specialization department user email');


    try {
      const patient = populatedAppointment.patient;
      const doctor = populatedAppointment.doctor;

      const [patientRecipient, doctorRecipient] = await Promise.all([
        resolveRecipient(patient),
        resolveRecipient(doctor),
      ]);

      const doctorName = doctor?.name || 'Doctor';
      const patientName = patient?.name || 'a patient';
      const when = `${date} at ${timeSlot}`;

      if (patientRecipient) {
        await Notification.create({
          recipient: patientRecipient.id,
          title: 'Appointment Booked',
          message: `Your appointment with Dr. ${doctorName} on ${when} has been scheduled.`,
          type: 'booking',
        });

        if (patientRecipient.email) {
          await sendEmail({
            to: patientRecipient.email,
            subject: 'Appointment Scheduled - HealthBridge',
            html: `
              <h2>Appointment Booked Successfully</h2>
              <p>Dear <strong>${escapeHtml(patientRecipient.name)}</strong>,</p>
              <p>Your appointment has been successfully scheduled.</p>
              <ul>
                <li><strong>Doctor:</strong> Dr. ${escapeHtml(doctorName)}</li>
                <li><strong>Date:</strong> ${escapeHtml(date)}</li>
                <li><strong>Time Slot:</strong> ${escapeHtml(timeSlot)}</li>
                <li><strong>Reason:</strong> ${escapeHtml(reason) || 'N/A'}</li>
              </ul>
            `,
          });
        }
      }

      if (doctorRecipient) {
        await Notification.create({
          recipient: doctorRecipient.id,
          title: 'New Appointment Scheduled',
          message: `New appointment booked with ${patientName} on ${when}.`,
          type: 'booking',
        });

        if (doctorRecipient.email) {
          await sendEmail({
            to: doctorRecipient.email,
            subject: 'New Appointment Scheduled - HealthBridge',
            html: `
              <h2>New Appointment on Your Schedule</h2>
              <p>Dear <strong>Dr. ${escapeHtml(doctorRecipient.name)}</strong>,</p>
              <p>A new appointment has been booked with you.</p>
              <ul>
                <li><strong>Patient:</strong> ${escapeHtml(patientName)}</li>
                <li><strong>Date:</strong> ${escapeHtml(date)}</li>
                <li><strong>Time Slot:</strong> ${escapeHtml(timeSlot)}</li>
                <li><strong>Reason:</strong> ${escapeHtml(reason) || 'N/A'}</li>
              </ul>
            `,
          });
        }
      }
    } catch (notifErr) {
      console.error('Non-fatal error creating notifications:', notifErr.message);
    }

    return res.status(201).json(populatedAppointment);

  } catch (error) {
    
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'This time slot was just booked by someone else. Please pick another.',
      });
    }
    return res.status(500).json({ message: error.message || 'Error booking appointment' });
  }
};


export const getAvailableSlots = async (req, res) => {
  try {
    const { doctorId, date } = req.query;

    if (!doctorId || !isValidDateString(date)) {
      return res
        .status(400)
        .json({ message: 'A doctor and a valid date are required.' });
    }

    const booked = await Appointment.find({
      doctor: doctorId,
      date,
      status: { $ne: 'cancelled' },
    })
      .select('timeSlot')
      .lean();

    const takenSlots = new Set(booked.map((appointment) => appointment.timeSlot));

    res.json({
      success: true,
      date,
      slots: TIME_SLOTS.map((slot) => ({
        slot,
        available: !takenSlots.has(slot),
      })),
    });
  } catch (error) {
    console.error('Error loading slots:', error);
    res.status(500).json({ message: 'Could not load available slots' });
  }
};

export const getAppointments = async (req, res) => {
  try {
    const { doctorId, patientId, status, search } = req.query;
    const { page, limit, skip } = getPagination(req.query);

    const query = {};

    if (doctorId) query.doctor = doctorId;
    if (patientId) query.patient = patientId;
    if (status) query.status = status;


    const role = String(req.user?.role || '').toLowerCase();

    if (role === 'doctor' || role === 'patient') {
      const profile =
        role === 'doctor'
          ? await Doctor.findOne({ user: req.user._id }).select('_id').lean()
          : await Patient.findOne({ user: req.user._id }).select('_id').lean();


      if (!profile) {
        return res.json({
          success: true,
          data: [],
          pagination: buildPaginationMeta(0, page, limit),
        });
      }

      query[role] = profile._id;
    }

    if (search) {
      const safeSearch = escapeRegex(search);
      const textMatch = { $regex: safeSearch, $options: 'i' };

      // Patient and doctor names live in other collections, so find the
      // matching people first and then match appointments by their ids.
      const [matchingPatients, matchingDoctors] = await Promise.all([
        Patient.find({ name: textMatch }).select('_id').lean(),
        Doctor.find({ name: textMatch }).select('_id').lean(),
      ]);

      const matches = [
        { patient: { $in: matchingPatients.map((p) => p._id) } },
        { doctor: { $in: matchingDoctors.map((d) => d._id) } },
        { reason: textMatch },
        { status: textMatch },
      ];

      if (mongoose.isValidObjectId(search)) {
        matches.push({ _id: search });
      }

      query.$or = matches;
    }

    const [total, appointments] = await Promise.all([
      Appointment.countDocuments(query),
      Appointment.find(query)
        .populate('patient', 'name email contact')
        .populate('doctor', 'name specialization department')
        .sort({ date: 1, slotIndex: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    res.json({
      success: true,
      data: appointments,
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (error) {
    console.error('Error fetching appointments:', error);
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

    const role = String(req.user?.role || '').toLowerCase();

    // Work out what this user is allowed to do with THIS appointment.
    let canManage = role === 'admin';
    let canCancelOnly = false;

    if (role === 'doctor') {
      const profile = await Doctor.findOne({ user: req.user._id }).select('_id').lean();
      canManage = Boolean(profile) && String(profile._id) === String(appointment.doctor);
    } else if (role === 'patient') {
      const profile = await Patient.findOne({ user: req.user._id }).select('_id').lean();
      // Patients may call off their own visit, but not confirm or complete it.
      canCancelOnly =
        Boolean(profile) && String(profile._id) === String(appointment.patient);
    }

    if (!canManage && !canCancelOnly) {
      return res
        .status(403)
        .json({ message: 'Not authorized to change this appointment.' });
    }

    if (canCancelOnly && (status !== 'cancelled' || date || timeSlot)) {
      return res
        .status(403)
        .json({ message: 'You can only cancel your own appointment.' });
    }

    // Rescheduling has to pass the same slot checks as a fresh booking.
    const isReschedule = Boolean(date || timeSlot);

    if (isReschedule) {
      const newDate = date || appointment.date;
      const newSlot = timeSlot || appointment.timeSlot;

      if (!isValidDateString(newDate)) {
        return res.status(400).json({ message: 'Date must be a valid YYYY-MM-DD date.' });
      }

      const newSlotIndex = getSlotIndex(newSlot);
      if (newSlotIndex === -1) {
        return res.status(400).json({ message: 'That is not a valid time slot.' });
      }

      const clash = await Appointment.findOne({
        _id: { $ne: appointment._id },
        doctor: appointment.doctor,
        date: newDate,
        timeSlot: newSlot,
        status: { $ne: 'cancelled' },
      });

      if (clash) {
        return res.status(409).json({
          message: 'That time slot is already booked for this doctor.',
        });
      }

      appointment.date = newDate;
      appointment.timeSlot = newSlot;
      appointment.slotIndex = newSlotIndex;
    }

    if (status) appointment.status = status;

    await appointment.save();

    const updated = await Appointment.findById(appointment._id)
      .populate('patient', 'name email contact user')
      .populate('doctor', 'name specialization department user email');

    try {
      if (status) {
        const patient = updated.patient;
        const doctor = updated.doctor;

        const [patientRecipient, doctorRecipient] = await Promise.all([
          resolveRecipient(patient),
          resolveRecipient(doctor),
        ]);

        const isCancelled = status === 'cancelled';
        const type = isCancelled ? 'cancellation' : 'status_change';
        const doctorName = doctor?.name || 'Doctor';
        const patientName = patient?.name || 'Patient';
        const title = isCancelled
          ? 'Appointment Cancelled'
          : `Appointment ${status.toUpperCase()}`;

        if (patientRecipient) {
          const message = `Your appointment with Dr. ${doctorName} on ${updated.date} is now ${status}.`;

          await Notification.create({
            recipient: patientRecipient.id,
            title,
            message,
            type,
          });

          if (patientRecipient.email) {
            await sendEmail({
              to: patientRecipient.email,
              subject: `${title} - HealthBridge`,
              html: `
                <h2>${escapeHtml(title)}</h2>
                <p>Dear <strong>${escapeHtml(patientRecipient.name)}</strong>,</p>
                <p>${escapeHtml(message)}</p>
              `,
            });
          }
        }

        if (doctorRecipient) {
          const message = `Appointment with ${patientName} on ${updated.date} is now ${status}.`;

          await Notification.create({
            recipient: doctorRecipient.id,
            title,
            message,
            type,
          });

          // Only mail the doctor for cancellations — a freed slot changes
          // their day. Routine status ticks stay in-app to avoid inbox noise.
          if (isCancelled && doctorRecipient.email) {
            await sendEmail({
              to: doctorRecipient.email,
              subject: `${title} - HealthBridge`,
              html: `
                <h2>${escapeHtml(title)}</h2>
                <p>Dear <strong>Dr. ${escapeHtml(doctorRecipient.name)}</strong>,</p>
                <p>${escapeHtml(message)}</p>
              `,
            });
          }
        }
      }
    } catch (notifErr) {
      console.error('Non-fatal error updating notification:', notifErr.message);
    }

    res.json(updated);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'That time slot was just taken. Please pick another.',
      });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: error.message || 'Failed to update appointment' });
  }
};