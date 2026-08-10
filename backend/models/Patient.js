import mongoose from "mongoose";

const patientSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Linked User account ID is required"],
    },
    name: {
      type: String,
      required: [true, "Please enter your name"],
      trim: true,
    },
    age: {
      type: Number,
      required: [true, "Please enter your age"],
      min: [0, "Age cannot be negative"],
      max: [130, "Please enter a realistic age"],
    },
    gender: {
      type: String,
      enum: ["Male", "Female", "Other"],
      required: [true, "Please enter your gender"],
    },
    contact: {
      type: String,
      required: [true, "Please enter your contact number"],
    },
    medicalHistory: {
      type: String,
      default: "None",
    },
    assignedDoctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
    },
  },
  { timestamps: true }
);

export default mongoose.model("Patient", patientSchema);