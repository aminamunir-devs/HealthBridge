import mongoose from "mongoose";


const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    actorName: { type: String, trim: true }, 
    actorRole: { type: String, trim: true },

    action: {
      type: String,
      required: true,
      trim: true, 
    },

    entityType: { type: String, trim: true }, 
    entityId: { type: mongoose.Schema.Types.ObjectId },
    entityLabel: { type: String, trim: true }, 

  
    details: { type: mongoose.Schema.Types.Mixed, default: {} },

    ipAddress: { type: String, trim: true },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1 });
auditLogSchema.index({ action: 1 });

export default mongoose.model("AuditLog", auditLogSchema);
