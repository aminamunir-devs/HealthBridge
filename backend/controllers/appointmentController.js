import Appointment from "../models/Appointment.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";


export const createAppointment = async (req, res) => {
  try {
    const { patientId, doctorId, date, timeSlot, reason } = req.body;


    const [patientExists, doctorExists] = await Promise.all([
      Patient.findById(patientId),
      Doctor.findById(doctorId),
    ]);

    if (!patientExists || !doctorExists) {
      return res.status(404).json({ message: "Invalid Patient or Doctor ID provided" });
    }


    const existing = await Appointment.findOne({
      doctor: doctorId,
      date,
      timeSlot,
      status: { $ne: "cancelled" },
    });

    if (existing) {
      return res.status(400).json({
        message: "This time slot is already booked for the selected doctor.",
      });
    }

    const appointment = await Appointment.create({
      patient: patientId,
      doctor: doctorId,
      date,
      timeSlot,
      reason,
      status: "pending",
    });

    const populatedAppointment = await Appointment.findById(appointment._id)
      .populate("patient", "name email contact")
      .populate("doctor", "name specialization department");

    return res.status(201).json({ success: true, data: populatedAppointment });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        message: "This time slot is already booked for the selected doctor.",
      });
    }
    return res.status(500).json({ message: error.message || "Error booking appointment" });
  }
};


export const getAppointments = async (req, res) => {
  try {
    let query = {};


    if (req.user.role === "Patient") {
      const patientDoc = await Patient.findOne({ user: req.user._id });
      query = { patient: patientDoc ? patientDoc._id : null };
    } else if (req.user.role === "Doctor") {
      const doctorDoc = await Doctor.findOne({ user: req.user._id });
      query = { doctor: doctorDoc ? doctorDoc._id : null };
    }

    const appointments = await Appointment.find(query)
      .populate("patient", "name email contact")
      .populate("doctor", "name specialization department")
      .sort({ date: 1, timeSlot: 1 });

    return res.status(200).json({ success: true, data: appointments });
  } catch (error) {
    return res.status(500).json({ message: `Server error: ${error.message}` });
  }
};


export const updateAppointmentStatus = async (req, res) => {
  try {
    const { status, date, timeSlot } = req.body;

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: "Appointment not found" });
    }

    if (status) appointment.status = status;
    if (date) appointment.date = date;
    if (timeSlot) appointment.timeSlot = timeSlot;

    await appointment.save();

    const updated = await Appointment.findById(appointment._id)
      .populate("patient", "name email contact")
      .populate("doctor", "name specialization department");

    return res.status(200).json({ success: true, data: updated });
  } catch (error) {
    return res.status(400).json({ message: error.message || "Failed to update appointment" });
  }
};