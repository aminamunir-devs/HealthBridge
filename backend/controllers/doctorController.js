import Doctor from "../models/Doctor.js";

export const getDoctors = async (req, res) => {
  try {
    const { specialization, department, search } = req.query;
    let query = {};
    if (specialization) {
      query.specialization = {
        $regex: specialization,
        $options: "i",
      };
    }
    if (department) {
      query.department = {
        $regex: department,
        $options: "i",
      };
    }
    if (search) {
      query.name = {
        $regex: search,
        $options: "i",
      };
    }
    const doctors = await Doctor.find(query).sort({ createdAt: -1 });
    res.status(200).json(doctors);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error fetching doctors", error: error.message });
  }
};

export const getDoctorById = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }
    res.status(200).json(doctor);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error fetching doctor details", error: error.message });
  }
};

export const createDoctor = async (req, res) => {
  try {
    const { name, specialization, department, contact, email, availability } =
      req.body;
    const existingDoctor = await Doctor.findOne({ email });
    if (existingDoctor) {
      return res
        .status(400)
        .json({ message: "Doctor with this email already exists" });
    }
    const newDoctor = await Doctor.create({
      name,
      specialization,
      department,
      contact,
      email,
      availability: availability || ["Mon-Fri: 9:00 AM - 5:00 PM"],
    });
    res.status(201).json(newDoctor);
  } catch (error) {
    res
      .status(400)
      .json({ message: "Error creating doctor profile", error: error.message });
  }
};

export const updateDoctor = async (req, res) => {
  try {
    const updatedDoctor = await Doctor.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!updatedDoctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    res.status(200).json(updatedDoctor);
  } catch (error) {
    res
      .status(400)
      .json({ message: "Error updating doctor profile", error: error.message });
  }
};

export const deleteDoctor = async (req, res) => {
  try {
    const doctor = await Doctor.findByIdAndDelete(req.params.id);

    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    res
      .status(200)
      .json({ message: "Doctor removed successfully", id: req.params.id });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error deleting doctor", error: error.message });
  }
};