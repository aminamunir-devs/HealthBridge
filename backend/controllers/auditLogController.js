import AuditLog from "../models/AuditLog.js";
import { escapeRegex } from "../utils/helpers.js";
import { getPagination, buildPaginationMeta } from "../utils/pagination.js";

/**
 * GET /api/audit-logs   (Admin only)
 * Read-only. There is no create/update/delete endpoint on purpose — an audit
 * trail nobody can edit is the only kind worth having.
 */
export const getAuditLogs = async (req, res) => {
  try {
    const { action, entityType, search, from, to } = req.query;
    const { page, limit, skip } = getPagination(req.query);

    const query = {};

    if (action) query.action = action;
    if (entityType) query.entityType = entityType;

    if (from || to) {
      query.createdAt = {};
      if (from) query.createdAt.$gte = new Date(from);
      if (to) query.createdAt.$lte = new Date(to);
    }

    if (search) {
      const textMatch = { $regex: escapeRegex(search), $options: "i" };
      query.$or = [
        { actorName: textMatch },
        { entityLabel: textMatch },
        { action: textMatch },
      ];
    }

    const [total, logs] = await Promise.all([
      AuditLog.countDocuments(query),
      AuditLog.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);

    res.json({
      success: true,
      data: logs,
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (error) {
    console.error("Error fetching audit logs:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};
