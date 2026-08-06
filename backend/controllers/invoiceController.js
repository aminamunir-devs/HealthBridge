import Invoice from "../models/Invoice.js";

// Fetch all invoices
export const getInvoices = async (req, res) => {
  try {
    const invoices = await Invoice.find()
      .populate("patient", "name email contact")
      .sort({ createdAt: -1 });

    res.json({ success: true, data: invoices });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Fetch single invoice by ID
export const getInvoiceById = async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id).populate(
      "patient",
      "name email contact"
    );

    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    res.json({ success: true, data: invoice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Cancel an invoice
export const cancelInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findByIdAndUpdate(
      req.params.id,
      { status: "CANCELLED" },
      { new: true }
    );

    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    res.json({ success: true, data: invoice, message: "Invoice cancelled" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Process offline payment
export const payOffline = async (req, res) => {
  try {
    const { paymentMethod } = req.body;
    const invoice = await Invoice.findByIdAndUpdate(
      req.params.id,
      {
        status: "PAID",
        paymentMethod: paymentMethod || "Cash",
        paidAt: new Date(),
      },
      { new: true }
    );

    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    res.json({ success: true, data: invoice, message: "Payment recorded successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Helper used by medicalRecordController or appointment processes
export const createInvoiceForAppointment = async (appointmentData) => {
  try {
    const { patient, doctor, amount, service } = appointmentData || {};
    const newInvoice = await Invoice.create({
      patient,
      doctor,
      grandTotal: amount || 0,
      service: service || "Medical Consultation",
      status: "UNPAID",
      createdAt: new Date(),
    });
    return newInvoice;
  } catch (error) {
    console.error("Error creating auto-invoice:", error.message);
    return null;
  }
};

// Generic invoice creation controller (if referenced in routes)
export const createInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.create(req.body);
    res.status(201).json({ success: true, data: invoice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};