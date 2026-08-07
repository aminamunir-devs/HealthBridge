/**
 * One-time repair for KAN-13.
 *
 * `Notification.recipient` is declared `ref: "User"`, but an old fallback in
 * appointmentController.js could store a Patient or Doctor profile _id there
 * instead. Those notifications are unreachable — the bell queries by User._id
 * and never matches them.
 *
 * This script finds them and rewrites the recipient to the profile's linked
 * User._id.
 *
 * Run from the backend folder:  node scripts/repairNotificationRecipients.js
 * Safe to run more than once — already-correct rows are skipped.
 */
import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Notification from "../models/Notification.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import User from "../models/User.js";

const run = async () => {
  await connectDB();

  const notifications = await Notification.find().select("_id recipient").lean();

  // One query for every valid User id, so the loop below needs no DB call to
  // decide whether a recipient is already correct.
  const users = await User.find().select("_id").lean();
  const validUserIds = new Set(users.map((u) => String(u._id)));

  console.log(
    `Scanning ${notifications.length} notifications against ${validUserIds.size} users...\n`
  );

  let alreadyValid = 0;
  let repaired = 0;
  let unresolved = 0;

  for (const notification of notifications) {
    const current = String(notification.recipient);

    if (validUserIds.has(current)) {
      alreadyValid++;
      continue;
    }

    // Not a User id — see whether it is a Patient or Doctor profile id.
    const profile =
      (await Patient.findById(current).select("user").lean()) ||
      (await Doctor.findById(current).select("user").lean());

    if (profile?.user) {
      await Notification.updateOne(
        { _id: notification._id },
        { recipient: profile.user }
      );
      console.log(`  fixed  ${notification._id}  ${current} -> ${profile.user}`);
      repaired++;
    } else {
      console.warn(
        `  ORPHAN ${notification._id}  recipient ${current} matches no User, Patient or Doctor`
      );
      unresolved++;
    }
  }

  console.log("\n--- summary ---");
  console.log(`  already valid : ${alreadyValid}`);
  console.log(`  repaired      : ${repaired}`);
  console.log(`  unresolved    : ${unresolved}`);
  console.log(
    unresolved > 0
      ? "\nOrphans left untouched. They belong to deleted records and can be removed manually."
      : "\nAll notifications now point at a valid User."
  );

  await mongoose.connection.close();
};

run().catch(async (error) => {
  console.error("Migration failed:", error);
  await mongoose.connection.close();
  process.exit(1);
});
