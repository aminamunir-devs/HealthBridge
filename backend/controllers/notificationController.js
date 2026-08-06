import Notification from "../models/Notification.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";

export const getUserNotifications = async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

    if (!req.user || !req.user._id) {
      return res.status(200).json({ success: true, data: [], unreadCount: 0 });
    }

    const userId = req.user._id;
    const recipientIds = [userId];

    // Check if user is a Patient
    try {
      const patientDoc = await Patient.findOne({
        $or: [{ user: userId }, { email: req.user.email }],
      });
      if (patientDoc?._id) recipientIds.push(patientDoc._id);
    } catch (e) {}

    // Check if user is a Doctor
    try {
      const doctorDoc = await Doctor.findOne({
        $or: [{ user: userId }, { email: req.user.email }],
      });
      if (doctorDoc?._id) recipientIds.push(doctorDoc._id);
    } catch (e) {}

    // Find notifications matching ANY of these recipient IDs
    const notifications = await Notification.find({ recipient: { $in: recipientIds } })
      .sort({ createdAt: -1 })
      .limit(30);

    const unreadCount = await Notification.countDocuments({
      recipient: { $in: recipientIds },
      isRead: false,
    });

    return res.json({
      success: true,
      data: notifications || [],
      unreadCount: unreadCount || 0,
    });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return res.status(200).json({ success: true, data: [], unreadCount: 0 });
  }
};

export const markAsRead = async (req, res) => {
  try {
    await Notification.findByIdAndUpdate(req.params.id, { isRead: true });
    return res.json({ success: true, message: "Marked as read" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const markAllAsRead = async (req, res) => {
  try {
    const userId = req.user._id;
    const recipientIds = [userId];

    const patientDoc = await Patient.findOne({ $or: [{ user: userId }, { email: req.user.email }] });
    if (patientDoc?._id) recipientIds.push(patientDoc._id);

    const doctorDoc = await Doctor.findOne({ $or: [{ user: userId }, { email: req.user.email }] });
    if (doctorDoc?._id) recipientIds.push(doctorDoc._id);

    await Notification.updateMany(
      { recipient: { $in: recipientIds }, isRead: false },
      { isRead: true }
    );
    return res.json({ success: true, message: "All marked as read" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};