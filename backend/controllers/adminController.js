import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import Appointment from "../models/Appointment.js";
import Invoice from "../models/Invoice.js";


export const getDashboardStats = async (req, res) => {
  try {
    // 1. Parallel execution for patient and doctor counts
    const [totalPatients, totalDoctors] = await Promise.all([
      Patient.countDocuments(),
      Doctor.countDocuments(),
    ]);

   
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const todaysAppointments = await Appointment.countDocuments({
      createdAt: { $gte: startOfToday, $lte: endOfToday },
    });

  
    const revenueResult = await Invoice.aggregate([
      { $match: { status: "paid" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    const totalRevenue = revenueResult.length > 0 ? revenueResult[0].total : 0;

    
    const monthlyData = await Appointment.aggregate([
      {
        $group: {
          _id: { $month: "$createdAt" },
          appointments: { $sum: 1 },
        },
      },
    ]);

    // 5. Map full 12-month timeline for Recharts
    const monthNames = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];

    const monthlyAppointments = monthNames.map((name, index) => {
      const monthNum = index + 1;
      const found = monthlyData.find((item) => item._id === monthNum);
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
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};