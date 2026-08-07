import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import Doctor from '../models/Doctor.js';
import User from '../models/User.js';
import Appointment from '../models/Appointment.js';
import { escapeRegex } from '../utils/helpers.js';
import { getPagination, buildPaginationMeta } from '../utils/pagination.js';


const toAvailabilityArray = (value) => {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === 'string') {
    return value.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return undefined;
};

export const getDoctors = async (req, res) => {
  try {
    const { specialization, department, search } = req.query;
    const { page, limit, skip } = getPagination(req.query);

    const query = {};

    if (specialization) {
      query.specialization = { $regex: escapeRegex(specialization), $options: 'i' };
    }

    if (department) {
      query.department = { $regex: escapeRegex(department), $options: 'i' };
    }

    if (search) {
      const safeSearch = escapeRegex(search);
      const matches = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { specialization: { $regex: safeSearch, $options: 'i' } },
        { department: { $regex: safeSearch, $options: 'i' } },
      ];

     
      if (mongoose.isValidObjectId(search)) {
        matches.push({ _id: search });
      }

      query.$or = matches;
    }


    const [total, doctors, departments, specializations] = await Promise.all([
      Doctor.countDocuments(query),
      Doctor.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Doctor.distinct('department'),
      Doctor.distinct('specialization'),
    ]);

    res.json({
      success: true,
      data: doctors,
      departments: departments.filter(Boolean).sort(),
      specializations: specializations.filter(Boolean).sort(),
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching doctors' });
  }
};

export const getDoctorById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid doctor id' });
    }

    const doctor = await Doctor.findById(req.params.id).lean();
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

    res.json({ success: true, data: doctor });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};


export const createDoctor = async (req, res) => {
  let createdUser = null;

  try {
    const {
      name,
      email,
      password,
      specialization,
      department,
      contact,
      availability,
      consultationFee,
    } = req.body;

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ message: 'Name, email and password are required' });
    }

    const emailTaken = await User.findOne({ email: email.toLowerCase() });
    if (emailTaken) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    createdUser = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
      role: 'Doctor',
    });

    const doctor = await Doctor.create({
      user: createdUser._id,
      name,
      email,
      specialization: specialization || 'General Medicine',
      department: department || 'General',
      contact: contact || '',
      ...(toAvailabilityArray(availability)
        ? { availability: toAvailabilityArray(availability) }
        : {}),
      ...(consultationFee !== undefined ? { consultationFee } : {}),
    });

    res.status(201).json({ success: true, data: doctor });
  } catch (error) {
   
    if (createdUser) {
      await User.findByIdAndDelete(createdUser._id).catch(() => {});
    }

    res.status(400).json({ message: error.message || 'Invalid doctor data' });
  }
};

export const updateDoctor = async (req, res) => {
  try {
    const { name, specialization, department, contact, email, availability, consultationFee } =
      req.body;

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (specialization !== undefined) updateData.specialization = specialization;
    if (department !== undefined) updateData.department = department;
    if (contact !== undefined) updateData.contact = contact;
    if (email !== undefined) updateData.email = email;
    if (consultationFee !== undefined) updateData.consultationFee = consultationFee;

    const parsedAvailability = toAvailabilityArray(availability);
    if (parsedAvailability) updateData.availability = parsedAvailability;

    const doctor = await Doctor.findByIdAndUpdate(req.params.id, updateData, {
      returnDocument: "after",
      runValidators: true,
    });

    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    if (doctor.user && (name !== undefined || email !== undefined)) {
      const userUpdate = {};
      if (name !== undefined) userUpdate.name = name;
      if (email !== undefined) userUpdate.email = email;

      await User.findByIdAndUpdate(doctor.user, userUpdate).catch((err) =>
        console.error('Could not sync doctor login:', err.message)
      );
    }

    res.json({ success: true, data: doctor });
  } catch (error) {
    res.status(400).json({ message: error.message || 'Update failed' });
  }
};

export const deleteDoctor = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }


    const appointmentCount = await Appointment.countDocuments({ doctor: doctor._id });

    if (appointmentCount > 0) {
      return res.status(409).json({
        message: `This doctor has ${appointmentCount} appointment(s) on record and cannot be deleted. Historical data must be preserved.`,
      });
    }

    await doctor.deleteOne();

   
    if (doctor.user) {
      await User.findByIdAndDelete(doctor.user).catch((err) =>
        console.error('Could not remove doctor login:', err.message)
      );
    }

    res.json({ success: true, message: 'Doctor removed successfully' });
  } catch (error) {
    console.error('Error deleting doctor:', error);
    res.status(500).json({ message: 'Server error deleting doctor' });
  }
};