import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import Appointment from "../models/Appointment.js";
import Invoice from "../models/Invoice.js";

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];


const getTodayString = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};

export const getDashboardStats = async (req, res) => {
  try {
    const today = getTodayString();
    const currentYear = new Date().getFullYear();

   
    const notCancelled = { status: { $ne: "cancelled" } };

    const [totalPatients, totalDoctors, todaysAppointments, revenueResult, monthlyData] =
      await Promise.all([
        Patient.countDocuments(),
        Doctor.countDocuments(),

        
        Appointment.countDocuments({ date: today, ...notCancelled }),

      
        Invoice.aggregate([
          { $group: { _id: null, total: { $sum: "$amountPaid" } } },
        ]),

        // Group this year's appointments by month. $substr pulls "08" out of
        // "2026-08-07" — characters 5 and 6 of the date string.
        Appointment.aggregate([
          { $match: { date: { $regex: `^${currentYear}-` }, ...notCancelled } },
          { $group: { _id: { $substr: ["$date", 5, 2] }, appointments: { $sum: 1 } } },
        ]),
      ]);

    const totalRevenue = revenueResult.length > 0 ? revenueResult[0].total : 0;

    // Recharts needs all 12 months present, even the empty ones.
    const monthlyAppointments = MONTH_NAMES.map((name, index) => {
      const monthKey = String(index + 1).padStart(2, "0");
      const found = monthlyData.find((item) => item._id === monthKey);

      return {
        month: name,
        appointments: found ? found.appointments : 0,
      };
    });

    res.json({
      success: true,
      stats: {
        totalPatients,
        totalDoctors,
        todaysAppointments,
        totalRevenue,
      },
      monthlyAppointments,
      year: currentYear,
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
