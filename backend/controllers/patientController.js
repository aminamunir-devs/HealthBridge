import Patient from "../models/Patient.js";


const escapeRegex = (text) => text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");

export const getPatients = async (req, res) => {
  try {
    
    const search = req.query.search;
    const safeSearch = search ? escapeRegex(search) : "";
    
    
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
    const skip = (page - 1) * limit;

    
    const query = safeSearch
      ? {
          $or: [
            { name: { $regex: safeSearch, $options: "i" } },
            { contact: { $regex: safeSearch, $options: "i" } },
          ],
        }
      : {};

    
    const total = await Patient.countDocuments(query);
    const patients = await Patient.find(query)
      .sort({ createdAt: -1 }) 
      .skip(skip)
      .limit(limit);

    
    res.status(200).json({
      success: true,
      data: patients,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getPatientById = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) {
      return res
        .status(404)
        .json({ success: false, message: "Patient not found" });
    } else {
      return res.status(200).json({ success: true, data: patient });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const createPatient = async (req, res) => {
  try {
    // Mass assignment prevention: explicit field allow-list
    const { name, age, gender, contact, medicalHistory, assignedDoctor } = req.body;

    const patient = await Patient.create({
      name,
      age,
      gender,
      contact,
      medicalHistory,
      assignedDoctor,
    });

    res.status(201).json({
      success: true,
      data: patient,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updatePatient = async (req, res) => {
  try {
    // Mass assignment prevention: explicit field allow-list
    const { name, age, gender, contact, medicalHistory, assignedDoctor } = req.body;

    const patient = await Patient.findByIdAndUpdate(
      req.params.id,
      { name, age, gender, contact, medicalHistory, assignedDoctor },
      { new: true, runValidators: true }
    );

    if (!patient) {
      return res.status(404).json({ success: false, message: "Patient not found" });
    }
    res.status(200).json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const deletePatient = async (req, res) => {
  try {
    const patient = await Patient.findByIdAndDelete(req.params.id);
    if (!patient) {
      return res.status(404).json({ success: false, message: "Patient not found" });
    }
    res.json({ success: true, message: "Patient deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};