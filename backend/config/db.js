import mongoose from "mongoose";

const connectDB = async () => {
  try {
    // This now checks both MONGO_URI and MONGO_URL so it never fails!
    const connString = process.env.MONGO_URI || process.env.MONGO_URL;

    if (!connString) {
      throw new Error("MongoDB connection string is missing in .env!");
    }

    await mongoose.connect(connString);

    console.log("MongoDB connected successfully");
  } catch (error) {
    console.error("MongoDB connection Error:", error.message);
    process.exit(1);
  }
};

export default connectDB;