import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Patient from "../models/Patient.js";
import User from "../models/User.js";
import Appointment from "../models/Appointment.js";
import Invoice from "../models/Invoice.js";
import { escapeRegex } from "../utils/helpers.js";
import { getPagination, buildPaginationMeta } from "../utils/pagination.js";

export const getPatients = async (req, res) => {
  try {
    const { search } = req.query;
    const { page, limit, skip } = getPagination(req.query);

    const query = {};

    if (search) {
      const safeSearch = escapeRegex(search);
      const matches = [
        { name: { $regex: safeSearch, $options: "i" } },
        { contact: { $regex: safeSearch, $options: "i" } },
      ];

      // Let the same box search by record ID, not just by name.
      if (mongoose.isValidObjectId(search)) {
        matches.push({ _id: search });
      }

      query.$or = matches;
    }

    // The count and the page of results don't depend on each other.
    const [total, patients] = await Promise.all([
      Patient.countDocuments(query),
      Patient.find(query)
        .populate("assignedDoctor", "name specialization")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      data: patients,
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getPatientById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid patient id" });
    }

    const patient = await Patient.findById(req.params.id)
      .populate("assignedDoctor", "name specialization department")
      .lean();

    if (!patient) {
      return res.status(404).json({ success: false, message: "Patient not found" });
    }

    return res.status(200).json({ success: true, data: patient });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * An empty string from a "no doctor selected" dropdown cannot be cast to an
 * ObjectId, so it has to become null before it reaches Mongoose. Without this
 * every edit of a patient with no assigned doctor fails with a CastError.
 */
const normaliseDoctorId = (value) => {
  if (value === undefined) return undefined;
  if (!value || value === "") return null;
  return value;
};

/**
 * POST /api/patients  (Admin, Doctor)
 *
 * A patient is two documents: a User (the login) and a Patient (the profile).
 * This used to create only the profile, which always failed because
 * Patient.user is required — so the endpoint never worked.
 */
export const createPatient = async (req, res) => {
  let createdUser = null;

  try {
    const { name, email, password, age, gender, contact, medicalHistory, assignedDoctor } =
      req.body;

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "Name, email and password are required" });
    }

    const emailTaken = await User.findOne({ email: email.toLowerCase() });
    if (emailTaken) {
      return res
        .status(409)
        .json({ success: false, message: "An account with this email already exists" });
    }

    createdUser = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
      role: "Patient",
    });

    const patient = await Patient.create({
      user: createdUser._id,
      name,
      age,
      gender,
      contact,
      medicalHistory,
      assignedDoctor: normaliseDoctorId(assignedDoctor),
    });

    res.status(201).json({ success: true, data: patient });
  } catch (error) {
    // No transaction here, so if the profile fails we undo the login rather
    // than leaving an account that can sign in with no patient record.
    if (createdUser) {
      await User.findByIdAndDelete(createdUser._id).catch(() => {});
    }

    res.status(400).json({ success: false, message: error.message });
  }
};

export const updatePatient = async (req, res) => {
  try {
    // Mass assignment prevention: explicit field allow-list
    const { name, email, age, gender, contact, medicalHistory, assignedDoctor } = req.body;

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (age !== undefined) updateData.age = age;
    if (gender !== undefined) updateData.gender = gender;
    if (contact !== undefined) updateData.contact = contact;
    if (medicalHistory !== undefined) updateData.medicalHistory = medicalHistory;

    const doctorId = normaliseDoctorId(assignedDoctor);
    if (doctorId !== undefined) updateData.assignedDoctor = doctorId;

    const patient = await Patient.findByIdAndUpdate(req.params.id, updateData, {
      returnDocument: "after",
      runValidators: true,
    });

    if (!patient) {
      return res.status(404).json({ success: false, message: "Patient not found" });
    }

    // Keep the login in step with the profile — otherwise the patient signs
    // in and receives email at the old address.
    if (patient.user && (name !== undefined || email !== undefined)) {
      const userUpdate = {};
      if (name !== undefined) userUpdate.name = name;
      if (email !== undefined) userUpdate.email = email;

      await User.findByIdAndUpdate(patient.user, userUpdate).catch((err) =>
        console.error("Could not sync patient login:", err.message)
      );
    }

    res.status(200).json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const deletePatient = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) {
      return res.status(404).json({ success: false, message: "Patient not found" });
    }

    // Refuse if anything at all references this patient — not just upcoming
    // items. Medical records and paid invoices are clinical and financial
    // history; they must never point at a patient who no longer exists.
    const [appointmentCount, invoiceCount] = await Promise.all([
      Appointment.countDocuments({ patient: patient._id }),
      Invoice.countDocuments({ patient: patient._id }),
    ]);

    if (appointmentCount > 0 || invoiceCount > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete: ${appointmentCount} appointment(s) and ${invoiceCount} invoice(s) reference this patient. Historical data must be preserved.`,
      });
    }

    await patient.deleteOne();

    // Remove the login too, or the account can still sign in with no profile.
    if (patient.user) {
      await User.findByIdAndDelete(patient.user).catch((err) =>
        console.error("Could not remove patient login:", err.message)
      );
    }

    res.json({ success: true, message: "Patient deleted successfully" });
  } catch (error) {
    console.error("Error deleting patient:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};