import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email address"],
    },

    password: {
      type: String,
      required: true,
      // Never returned by a normal query. Login must ask for it explicitly
      // with .select("+password"), so a stray User.find() cannot leak hashes.
      select: false,
    },
    role: {
      type: String,
      enum: ["Admin", "Doctor", "Patient"],
      default: "Patient",
    },
  },
  { timestamps: true },
);
export default mongoose.model("User", userSchema);




