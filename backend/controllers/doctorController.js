import Doctor from '../models/Doctor.js';
import { escapeRegex } from '../utils/helpers.js';

export const getDoctors = async (req, res) => {
  try {
    const { specialization, department, search } = req.query;
    
    
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
    const skip = (page - 1) * limit;

    let query = {};

    if (specialization) {
      query.specialization = { $regex: escapeRegex(specialization), $options: 'i' };
    }

    if (department) {
      query.department = { $regex: escapeRegex(department), $options: 'i' };
    }

    if (search) {
      const safeSearch = escapeRegex(search);
      query.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { specialization: { $regex: safeSearch, $options: 'i' } },
        { department: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    
    const total = await Doctor.countDocuments(query);
    const doctors = await Doctor.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

  
    res.json({
      success: true,
      data: doctors,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching doctors' });
  }
};

export const getDoctorById = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }
    res.json(doctor);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const createDoctor = async (req, res) => {
  try {
    const { name, specialization, department, contact, email, availability } = req.body;

    const doctor = await Doctor.create({
      name,
      specialization,
      department,
      contact,
      email,
      availability: Array.isArray(availability)
        ? availability
        : availability ? availability.split(',').map((s) => s.trim()) : [],
    });

    res.status(201).json(doctor);
  } catch (error) {
    res.status(400).json({ message: error.message || 'Invalid doctor data' });
  }
};

export const updateDoctor = async (req, res) => {
  try {
    const { name, specialization, department, contact, email, availability } = req.body;

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (specialization !== undefined) updateData.specialization = specialization;
    if (department !== undefined) updateData.department = department;
    if (contact !== undefined) updateData.contact = contact;
    if (email !== undefined) updateData.email = email;

    if (availability !== undefined) {
      updateData.availability = Array.isArray(availability)
        ? availability
        : availability.split(',').map((s) => s.trim()).filter(Boolean);
    }

    const doctor = await Doctor.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    res.json(doctor);
  } catch (error) {
    res.status(400).json({ message: error.message || 'Update failed' });
  }
};

export const deleteDoctor = async (req, res) => {
  try {
    const doctor = await Doctor.findByIdAndDelete(req.params.id);
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }
    res.json({ message: 'Doctor removed successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error deleting doctor' });
  }
};