import User from "../models/User.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: "30d" });
};

export const registerUserByAdmin = async (req, res) => {
  try {
    const { 
      name, 
      email, 
      password, 
      role, 
      contact, 
      gender, 
      age, 
      medicalHistory, 
      assignedDoctor,
      specialization,
      department
    } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({ message: "Enter all required fields" });
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: "User already exists with this email" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    
    const newUser = await User.create({
      name,
      email,
      password: hashedPassword,
      role,
      contact,
      gender,
      age,
    });

    
    if (role === "Patient") {
      await Patient.create({
        user: newUser._id,
        name,
        email,
        age: Number(age) || 0,
        gender: gender || "Male",
        contact: contact || "",
        medicalHistory: medicalHistory || "",
        assignedDoctor: assignedDoctor || null,
      });
    }

    // 3. If Doctor, also add to 'doctors' collection
    if (role === "Doctor") {
      await Doctor.create({
        user: newUser._id,
        name,
        email,
        contact: contact || "",
        specialization: specialization || "General Medicine",
        department: department || "General",
      });
    }

    return res.status(201).json({
      success: true,
      data: newUser,
    });
  } catch (error) {
    return res.status(500).json({ message: `Server error: ${error.message}` });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Enter all required fields" });
    }
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(401).json({ message: "Invalid email or Password" });
    }
    const isPasswordMatch = await bcrypt.compare(password, user.password);

    if (!isPasswordMatch) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    res.status(200).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id, user.role),
    });
  } catch (error) {
    res.status(500).json({ message: `Server error: ${error.message}` });
  }
};

export const getMe = (req, res) => {
  try {
    res.status(200).json(req.user);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};