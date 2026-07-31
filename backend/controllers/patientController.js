import Patient from "../models/Patient.js";


const escapeRegex = (text) => text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");

export const getPatients = async (req, res) => {
  try {
    const search = req.query.search;
    
   
    const safeSearch = search ? escapeRegex(search) : "";
    const query = safeSearch ? { name: { $regex: safeSearch, $options: "i" } } : {};

    const patient = await Patient.find(query);
    res.json({ success: true, data: patient });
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