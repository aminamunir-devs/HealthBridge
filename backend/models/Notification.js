import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", 
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ["booking", "cancellation", "status_change", "general"],
      default: "general",
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true, 
  }
);

// The bell's two queries, one index each. Without these every poll is a full
// collection scan.
notificationSchema.index({ recipient: 1, createdAt: -1 }); // recent list
notificationSchema.index({ recipient: 1, isRead: 1 }); // unread count

export default mongoose.model("Notification", notificationSchema);