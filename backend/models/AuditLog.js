import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      enum: [
        "INVOICE_CREATED",
        "INVOICE_UPDATED",
        "INVOICE_PAID",
        "OFFLINE_PAYMENT",
        "STRIPE_PAYMENT",
        "INVOICE_PARTIALLY_PAID",
        "INVOICE_CANCELLED",
        "INVOICE_REFUNDED",
        "INVOICE_DELETED",
        "INVOICE_DUPLICATED",
      ],
    },
    invoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      required: false, // Set to false to avoid validation crashes during system operations
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ipAddress: { type: String, default: "" },
  },
  { timestamps: true }
);

const AuditLog = mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);
export default AuditLog;