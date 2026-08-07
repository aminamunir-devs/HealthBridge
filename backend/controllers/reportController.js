import Invoice from "../models/Invoice.js";

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// Money actually received lives in the payments array, not on the invoice
// status — that way partial payments are counted correctly.
const UNPAID_STATUSES = ["pending", "partially_paid", "overdue"];

/**
 * GET /api/reports/billing   (Admin only)
 * Every billing report the ticket asks for, in one response.
 */
export const getBillingReports = async (req, res) => {
  try {
    const now = new Date();
    const currentYear = now.getFullYear();

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    thirtyDaysAgo.setHours(0, 0, 0, 0);

    const [
      totals,
      outstanding,
      statusBreakdown,
      dailyRevenue,
      monthlyRevenue,
      revenueByDoctor,
      revenueByService,
      paymentMethods,
    ] = await Promise.all([
      // --- Total revenue and invoice count ---
      Invoice.aggregate([
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: "$amountPaid" },
            totalBilled: { $sum: "$grandTotal" },
            invoiceCount: { $sum: 1 },
          },
        },
      ]),

      // --- Outstanding payments still owed ---
      Invoice.aggregate([
        { $match: { status: { $in: UNPAID_STATUSES } } },
        {
          $group: {
            _id: null,
            amount: { $sum: "$balanceDue" },
            count: { $sum: 1 },
          },
        },
      ]),

      // --- Paid vs unpaid vs everything else ---
      Invoice.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            amount: { $sum: "$grandTotal" },
          },
        },
        { $sort: { count: -1 } },
      ]),

      // --- Daily revenue, last 30 days ---
      Invoice.aggregate([
        { $unwind: "$payments" },
        { $match: { "payments.paidAt": { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$payments.paidAt" },
            },
            amount: { $sum: "$payments.amount" },
          },
        },
        { $sort: { _id: 1 } },
      ]),

      // --- Monthly revenue, current year ---
      Invoice.aggregate([
        { $unwind: "$payments" },
        {
          $match: {
            "payments.paidAt": {
              $gte: new Date(`${currentYear}-01-01`),
              $lte: new Date(`${currentYear}-12-31T23:59:59.999Z`),
            },
          },
        },
        {
          $group: {
            _id: { $month: "$payments.paidAt" },
            amount: { $sum: "$payments.amount" },
          },
        },
      ]),

      // --- Revenue by doctor ---
      Invoice.aggregate([
        { $match: { amountPaid: { $gt: 0 } } },
        { $group: { _id: "$doctor", amount: { $sum: "$amountPaid" } } },
        {
          $lookup: {
            from: "doctors",
            localField: "_id",
            foreignField: "_id",
            as: "doctor",
          },
        },
        { $unwind: { path: "$doctor", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 0,
            name: { $ifNull: ["$doctor.name", "Unknown"] },
            specialization: "$doctor.specialization",
            amount: 1,
          },
        },
        { $sort: { amount: -1 } },
      ]),

      // --- Revenue by service category ---
      // Attributed from the line items of invoices that have been paid.
      Invoice.aggregate([
        { $match: { amountPaid: { $gt: 0 } } },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.category",
            amount: { $sum: "$items.total" },
            count: { $sum: "$items.quantity" },
          },
        },
        { $sort: { amount: -1 } },
      ]),

      // --- Payment method breakdown ---
      Invoice.aggregate([
        { $unwind: "$payments" },
        {
          $group: {
            _id: "$payments.method",
            amount: { $sum: "$payments.amount" },
            count: { $sum: 1 },
          },
        },
        { $sort: { amount: -1 } },
      ]),
    ]);

    // Fill in the months with no payments so the chart has all 12 bars.
    const monthlySeries = MONTH_NAMES.map((name, index) => {
      const found = monthlyRevenue.find((row) => row._id === index + 1);
      return { month: name, amount: found ? Math.round(found.amount * 100) / 100 : 0 };
    });

    const summary = totals[0] || { totalRevenue: 0, totalBilled: 0, invoiceCount: 0 };
    const owed = outstanding[0] || { amount: 0, count: 0 };

    res.json({
      success: true,
      year: currentYear,
      summary: {
        totalRevenue: summary.totalRevenue,
        totalBilled: summary.totalBilled,
        invoiceCount: summary.invoiceCount,
        outstandingAmount: owed.amount,
        outstandingCount: owed.count,
      },
      statusBreakdown: statusBreakdown.map((row) => ({
        status: row._id,
        count: row.count,
        amount: row.amount,
      })),
      dailyRevenue: dailyRevenue.map((row) => ({ date: row._id, amount: row.amount })),
      monthlyRevenue: monthlySeries,
      revenueByDoctor,
      revenueByService: revenueByService.map((row) => ({
        category: row._id,
        amount: row.amount,
        count: row.count,
      })),
      paymentMethods: paymentMethods.map((row) => ({
        method: row._id,
        amount: row.amount,
        count: row.count,
      })),
    });
  } catch (error) {
    console.error("Billing report error:", error);
    res.status(500).json({ success: false, message: "Could not build reports" });
  }
};
