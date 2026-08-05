// backend/controllers/auditLogController.js
import AuditLog from "../models/AuditLog.js";

export const getAuditLogs = async (req, res) => {
  try {
    const { invoiceId, action, limit = 50, page = 1 } = req.query;

    let query = {};
    if (invoiceId) query.invoice = invoiceId;
    if (action) query.action = action;

    const logs = await AuditLog.find(query)
      .populate("performedBy", "name email role")
      .populate("invoice", "invoiceNumber status grandTotal")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const total = await AuditLog.countDocuments(query);

    res.status(200).json({
      success: true,
      count: logs.length,
      total,
      data: logs,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};