import AuditLog from "../models/AuditLog.js";

/**
 * Writes one audit entry.
 *
 * Deliberately never throws. Logging must not be able to fail the action it
 * is recording — a payment that succeeded should stay succeeded even if the
 * audit write fails.
 *
 * `req` may be omitted for things the server does on its own, such as a
 * Stripe webhook, where there is no logged-in user.
 */
export const recordAudit = async ({
  req,
  action,
  entityType,
  entityId,
  entityLabel,
  details = {},
}) => {
  try {
    await AuditLog.create({
      actor: req?.user?._id,
      actorName: req?.user?.name || (req ? "Unknown user" : "System"),
      actorRole: req?.user?.role || "system",
      action,
      entityType,
      entityId,
      entityLabel,
      details,
      ipAddress: req?.ip,
    });
  } catch (error) {
    console.error(`Audit log failed for "${action}":`, error.message);
  }
};
