import User from "../models/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const MIN_PASSWORD_LENGTH = 8;

const generateToken = (id, role) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET, {
    
    expiresIn: process.env.JWT_EXPIRE || "7d",
  });


export const registerUserByAdmin = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }

    if (role && role !== "Admin") {
      return res.status(400).json({
        message: `Use POST /api/${role.toLowerCase()}s to create a ${role}, so the profile is created too.`,
      });
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({
        message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
      });
    }

    const userExists = await User.findOne({ email: email.toLowerCase() });
    if (userExists) {
      return res.status(409).json({ message: "User already exists with this email" });
    }

    const newUser = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
      role: "Admin",
    });

    
    return res.status(201).json({
      success: true,
      data: {
        _id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
      },
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: `Server error: ${error.message}` });
  }
};


export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Enter all required fields" });
    }

    
    const user = await User.findOne({ email: email.toLowerCase() }).select("+password");


    const hashToCheck = user?.password || "$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvaliduu";
    const isPasswordMatch = await bcrypt.compare(password, hashToCheck);

    if (!user || !isPasswordMatch) {
     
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


export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("name email role createdAt");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
