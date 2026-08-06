export const getAuditLogs = async (req, res) => {
  try {
    res.json({
      success: true,
      data: [],
      message: "Audit logging placeholder active",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};