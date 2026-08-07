/**
 * Creates the first Admin account.
 *
 * Needed because POST /api/auth/register is itself Admin-only — on a fresh
 * database there would otherwise be no way to get the first admin in, and
 * nobody could log in at all.
 *
 * Run from the backend folder:
 *   node scripts/seedAdmin.js
 *   node scripts/seedAdmin.js admin@hospital.com MyPassword123 "Head Admin"
 *
 * Safe to run twice — an existing account is left alone.
 */
import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import connectDB from "../config/db.js";
import User from "../models/User.js";

const [, , emailArg, passwordArg, nameArg] = process.argv;

const email = (emailArg || "admin@healthbridge.com").toLowerCase();
const password = passwordArg || "Admin@12345";
const name = nameArg || "System Admin";

const run = async () => {
  await connectDB();

  const existing = await User.findOne({ email });

  if (existing) {
    console.log(`\nAn account already exists for ${email} (role: ${existing.role}).`);
    console.log("Nothing changed. Delete it first if you want a fresh one.\n");
  } else {
    await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
      role: "Admin",
    });

    console.log("\nAdmin account created:");
    console.log(`   email    : ${email}`);
    console.log(`   password : ${password}`);
    console.log("\nSign in at http://localhost:5173/admin");
    console.log("Change this password once you are logged in.\n");
  }

  await mongoose.connection.close();
};

run().catch(async (error) => {
  console.error("Seeding failed:", error.message);
  await mongoose.connection.close();
  process.exit(1);
});
