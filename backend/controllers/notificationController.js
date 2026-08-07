import mongoose from "mongoose";
import Notification from "../models/Notification.js";

const RECENT_LIMIT = 30;

/**
 * GET /api/notifications
 * Recent notifications for the logged-in user, newest first.
 */
export const getUserNotifications = async (req, res) => {
  try {
    // The bell polls this endpoint, so never let a proxy or the browser
    // serve a stale unread count.
    res.setHeader("Cache-Control", "no-store");

    const recipient = req.user._id;

    // Independent queries, so run them together instead of one after the other.
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipient })
        .sort({ createdAt: -1 })
        .limit(RECENT_LIMIT)
        .lean(),
      Notification.countDocuments({ recipient, isRead: false }),
    ]);

    return res.json({ success: true, data: notifications, unreadCount });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to load notifications" });
  }
};

/**
 * PUT /api/notifications/:id/read
 */
export const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    // Without this an unparseable id throws a CastError and surfaces as a 500.
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid notification id" });
    }

    // `recipient` in the filter IS the authorization check — someone else's
    // notification simply won't match, so it cannot be modified.
    const notification = await Notification.findOneAndUpdate(
      { _id: id, recipient: req.user._id },
      { isRead: true },
      { returnDocument: "after" }
    ).lean();

    if (!notification) {
      return res
        .status(404)
        .json({ success: false, message: "Notification not found" });
    }

    return res.json({ success: true, data: notification });
  } catch (error) {
    console.error("Error marking notification as read:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to update notification" });
  }
};

/**
 * PUT /api/notifications/read-all
 */
export const markAllAsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { isRead: true }
    );

    return res.json({ success: true, modifiedCount: result.modifiedCount });
  } catch (error) {
    console.error("Error marking all notifications as read:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to update notifications" });
  }
};
