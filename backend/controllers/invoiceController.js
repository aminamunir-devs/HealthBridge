import Stripe from "stripe";
import PDFDocument from "pdfkit";
import Invoice from "../models/Invoice.js";
import Doctor from "../models/Doctor.js";
import Patient from "../models/Patient.js";
import User from "../models/User.js";
import AuditLog from "../models/AuditLog.js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "");

/**
 * Helper to record audit logs safely without throwing unhandled exceptions
 */
const logAuditAction = async (action, invoiceId, userId, details = {}, ip = "") => {
  try {
    if (AuditLog) {
      await AuditLog.create({
        action,
        invoice: invoiceId,
        performedBy: userId || null,
        details,
        ipAddress: ip,
      });
    }
  } catch (err) {
    console.error(`[AuditLog Error] Failed to log ${action}:`, err.message);
  }
};

/**
 * Auto-generate invoice when appointment completed/booked
 */
export const createInvoiceForAppointment = async (appointmentData) => {
  try {
    let appointmentId = appointmentData?._id || appointmentData;
    let patient = appointmentData?.patient;
    let doctor = appointmentData?.doctor;
    let fee = appointmentData?.fee || appointmentData?.consultationFee || 100;

    const patientId = patient?._id ? patient._id : patient;
    let doctorId = doctor?._id ? doctor._id : doctor;

    if (!patientId) {
      console.warn("Skipping invoice creation: Missing patient ID");
      return null;
    }

    let existingInvoice = await Invoice.findOne({ appointment: appointmentId });
    if (existingInvoice) return existingInvoice;

    const subtotal = Number(fee);
    const taxAmount = Number((subtotal * 0.05).toFixed(2));
    const grandTotal = subtotal + taxAmount;

    const invoice = new Invoice({
      appointment: appointmentId,
      patient: patientId,
      doctor: doctorId || null,
      items: [
        {
          description: "General Medical Consultation",
          quantity: 1,
          unitPrice: subtotal,
          amount: subtotal,
        },
      ],
      subtotal,
      taxPercentage: 5,
      taxAmount,
      discountAmount: 0,
      grandTotal,
      dueAmount: grandTotal,
      status: "pending",
      paymentMethod: "Pending",
    });

    await invoice.save();
    await logAuditAction("INVOICE_CREATED", invoice._id, null, { source: "AUTOMATIC_APPOINTMENT" });

    return invoice;
  } catch (error) {
    console.error("Error creating invoice for appointment:", error);
    return null;
  }
};

/**
 * Get all invoices with Role-based filtering
 */
export const getInvoices = async (req, res) => {
  try {
    let query = {};

    if (req.user?.role?.toLowerCase() === "patient") {
      const patientProfile = await Patient.findOne({ user: req.user._id });
      query.patient = patientProfile ? patientProfile._id : req.user._id;
    } else if (req.user?.role?.toLowerCase() === "doctor") {
      const doctorProfile = await Doctor.findOne({ user: req.user._id });
      if (doctorProfile) {
        query.$or = [{ doctor: doctorProfile._id }, { doctor: req.user._id }];
      } else {
        query.doctor = req.user._id;
      }
    }

    let invoices = await Invoice.find(query)
      .populate("patient")
      .populate("doctor")
      .sort({ createdAt: -1 })
      .lean();

    // Resolves doctor details if default population fails
    invoices = await Promise.all(
      invoices.map(async (inv) => {
        if (!inv.doctor) return inv;
        if (typeof inv.doctor === "object" && inv.doctor.name) return inv;

        const docProfile = await Doctor.findById(inv.doctor).populate("user").lean();
        if (docProfile) {
          inv.doctor = {
            _id: docProfile._id,
            name: docProfile.name || docProfile.user?.name,
            specialization: docProfile.specialization,
          };
          return inv;
        }

        const userProfile = await User.findById(inv.doctor).select("name email role").lean();
        if (userProfile) {
          inv.doctor = userProfile;
          return inv;
        }

        return inv;
      })
    );

    res.status(200).json({
      success: true,
      count: invoices.length,
      data: invoices,
    });
  } catch (error) {
    console.error("Invoice API Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Record Offline / Partial Payment
 */
export const recordOfflinePayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentMethod, amountPaid } = req.body;

    const invoice = await Invoice.findById(id);
    if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });

    const addedAmount = Number(amountPaid) || invoice.dueAmount || invoice.grandTotal;
    const newAmountPaid = (invoice.amountPaid || 0) + addedAmount;

    invoice.amountPaid = newAmountPaid;
    invoice.paymentMethod = paymentMethod || "Cash";

    let actionName = "OFFLINE_PAYMENT";
    if (invoice.amountPaid >= invoice.grandTotal) {
      invoice.status = "paid";
      invoice.dueAmount = 0;
      invoice.paidAt = new Date();
      actionName = "INVOICE_PAID";
    } else {
      invoice.status = "partially_paid";
      invoice.dueAmount = Math.max(0, invoice.grandTotal - invoice.amountPaid);
      actionName = "INVOICE_PARTIALLY_PAID";
    }

    await invoice.save();
    await logAuditAction(actionName, invoice._id, req.user?._id, { amountPaid: addedAmount, method: paymentMethod }, req.ip);

    res.status(200).json({ success: true, message: "Payment recorded successfully", data: invoice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Edit Invoice line items & Recalculate totals before payment
 */
export const updateInvoice = async (req, res) => {
  try {
    const { id } = req.params;
    const { items, discountAmount, taxPercentage, notes } = req.body;

    const invoice = await Invoice.findById(id);
    if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });

    if (invoice.status === "paid") {
      return res.status(400).json({ success: false, message: "Paid invoices cannot be edited." });
    }

    if (items) {
      invoice.items = items.map((item) => ({
        ...item,
        amount: Number(item.quantity || 1) * Number(item.unitPrice || 0),
      }));
    }

    if (discountAmount !== undefined) invoice.discountAmount = Number(discountAmount);
    if (taxPercentage !== undefined) invoice.taxPercentage = Number(taxPercentage);
    if (notes !== undefined) invoice.notes = notes;

    // Recalculate subtotal, tax, and grand total
    const subtotal = invoice.items.reduce((sum, item) => sum + (item.amount || 0), 0);
    const taxAmount = Number(((subtotal * invoice.taxPercentage) / 100).toFixed(2));
    const grandTotal = Math.max(0, subtotal + taxAmount - invoice.discountAmount);

    invoice.subtotal = subtotal;
    invoice.taxAmount = taxAmount;
    invoice.grandTotal = grandTotal;
    invoice.dueAmount = Math.max(0, grandTotal - (invoice.amountPaid || 0));

    await invoice.save();
    await logAuditAction("INVOICE_UPDATED", invoice._id, req.user?._id, { updatedFields: req.body }, req.ip);

    res.status(200).json({ success: true, data: invoice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Void/Cancel Invoice
 */
export const cancelInvoice = async (req, res) => {
  try {
    const { id } = req.params;
    const invoice = await Invoice.findById(id);
    if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });

    invoice.status = "cancelled";
    await invoice.save();

    await logAuditAction("INVOICE_CANCELLED", invoice._id, req.user?._id, {}, req.ip);

    res.status(200).json({ success: true, message: "Invoice cancelled", data: invoice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Refund Payment (Stripe + Manual)
 */
export const refundInvoice = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const invoice = await Invoice.findById(id);
    if (!invoice || invoice.status !== "paid") {
      return res.status(400).json({ success: false, message: "Only paid invoices can be refunded." });
    }

    if (invoice.transactionId && invoice.paymentMethod === "Stripe") {
      await stripe.refunds.create({ payment_intent: invoice.transactionId });
    }

    invoice.status = "refunded";
    invoice.refundReason = reason || "Customer request";
    invoice.dueAmount = 0; // Settled via refund
    await invoice.save();

    await logAuditAction("INVOICE_REFUNDED", invoice._id, req.user?._id, { reason }, req.ip);

    res.status(200).json({ success: true, message: "Invoice refunded successfully", data: invoice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Delete Unpaid Invoice (Admin only)
 */
export const deleteUnpaidInvoice = async (req, res) => {
  try {
    const { id } = req.params;
    const invoice = await Invoice.findById(id);

    if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });
    if (invoice.status === "paid") {
      return res.status(400).json({ success: false, message: "Cannot delete a paid invoice." });
    }

    await Invoice.findByIdAndDelete(id);
    await logAuditAction("INVOICE_DELETED", id, req.user?._id, {}, req.ip);

    res.status(200).json({ success: true, message: "Unpaid invoice deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Create Stripe Payment Intent
 */
export const createStripePaymentIntent = async (req, res) => {
  try {
    const { id } = req.params;
    const invoice = await Invoice.findById(id);
    if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });

    const amountInCents = Math.round((invoice.dueAmount || invoice.grandTotal || 100) * 100);

    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountInCents,
      currency: "usd",
      metadata: { invoiceId: invoice._id.toString() },
    });

    res.status(200).json({
      success: true,
      clientSecret: paymentIntent.client_secret,
    });
  } catch (error) {
    console.error("Stripe Intent Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createStripeIntent = createStripePaymentIntent;

/**
 * Confirm Stripe Payment manually from Frontend
 */
export const confirmStripePayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentIntentId } = req.body;

    const invoice = await Invoice.findById(id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    invoice.status = "paid";
    invoice.dueAmount = 0;
    invoice.amountPaid = invoice.grandTotal;
    invoice.paymentMethod = "Stripe";
    if (paymentIntentId) invoice.transactionId = paymentIntentId;
    invoice.paidAt = new Date();

    await invoice.save();
    await logAuditAction("STRIPE_PAYMENT", invoice._id, req.user?._id, { paymentIntentId }, req.ip);

    res.status(200).json({
      success: true,
      message: "Payment confirmed successfully",
      data: invoice,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Stripe Webhook Handler (Captures Receipt URL & Auto Confirm)
 */
export const handleStripeWebhook = async (req, res) => {
  const sig = req.headers["stripe-signature"];
  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET || ""
    );
  } catch (err) {
    console.error(`Webhook Error: ${err.message}`);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === "payment_intent.succeeded") {
    const paymentIntent = event.data.object;
    const invoiceId = paymentIntent.metadata?.invoiceId;

    if (invoiceId) {
      const invoice = await Invoice.findById(invoiceId);
      if (invoice) {
        let receiptUrl = "";
        if (paymentIntent.latest_charge) {
          const charge = await stripe.charges.retrieve(paymentIntent.latest_charge);
          receiptUrl = charge.receipt_url;
        }

        invoice.status = "paid";
        invoice.paymentMethod = "Stripe";
        invoice.amountPaid = invoice.grandTotal;
        invoice.dueAmount = 0;
        invoice.transactionId = paymentIntent.id;
        invoice.stripeReceiptUrl = receiptUrl;
        invoice.paidAt = new Date();
        await invoice.save();

        await logAuditAction("STRIPE_PAYMENT", invoice._id, null, { paymentIntentId: paymentIntent.id, viaWebhook: true });
      }
    }
  }

  res.json({ received: true });
};

/**
 * Download PDF Invoice
 */
export const downloadInvoicePDF = async (req, res) => {
  try {
    const { id } = req.params;
    let invoice = await Invoice.findById(id).populate("patient").populate("doctor").lean();

    if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });

    let doctorName = invoice.doctor?.name || "Unassigned";
    const patientName = invoice.patient?.name || "Patient";

    const doc = new PDFDocument({ margin: 50 });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=Invoice-${invoice.invoiceNumber || id}.pdf`);

    doc.pipe(res);

    doc.fontSize(20).text("HealthBridge Hospital", { align: "center" });
    doc.fontSize(10).text("123 Health Sciences Blvd, Medical District", { align: "center" });
    doc.moveDown(2);

    doc.fontSize(10).text(`Invoice #: ${invoice.invoiceNumber || invoice._id}`);
    doc.text(`Status: ${invoice.status?.toUpperCase()}`);
    doc.text(`Payment Method: ${invoice.paymentMethod || "Pending"}`);
    doc.moveDown();

    doc.text(`Patient: ${patientName}`);
    doc.text(`Doctor: ${doctorName}`);
    doc.moveDown(2);

    doc.fontSize(12).text("Services Provided:", { underline: true });
    (invoice.items || []).forEach((item) => {
      doc.fontSize(10).text(`- ${item.description} (x${item.quantity}): $${Number(item.amount || 0).toFixed(2)}`);
    });

    doc.moveDown();
    doc.fontSize(12).text(`Total Amount: $${Number(invoice.grandTotal || 0).toFixed(2)}`, { bold: true });

    doc.end();
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Revenue Analytics & Billing Reports
 */
export const getBillingReports = async (req, res) => {
  try {
    const totalRevenueAgg = await Invoice.aggregate([
      { $match: { status: "paid" } },
      { $group: { _id: null, total: { $sum: "$grandTotal" } } },
    ]);

    const revenueByDoctor = await Invoice.aggregate([
      { $match: { status: "paid" } },
      { $group: { _id: "$doctor", totalRevenue: { $sum: "$grandTotal" }, count: { $sum: 1 } } },
    ]);

    const paymentMethodBreakdown = await Invoice.aggregate([
      { $match: { status: "paid" } },
      { $group: { _id: "$paymentMethod", total: { $sum: "$grandTotal" }, count: { $sum: 1 } } },
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalRevenue: totalRevenueAgg[0]?.total || 0,
        revenueByDoctor,
        paymentMethodBreakdown,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Duplicate an existing invoice for recurring or similar treatments
 */
export const duplicateInvoice = async (req, res) => {
  try {
    const { id } = req.params;
    const originalInvoice = await Invoice.findById(id).lean();

    if (!originalInvoice) {
      return res.status(404).json({ success: false, message: "Original invoice not found" });
    }

    delete originalInvoice._id;
    delete originalInvoice.invoiceNumber;
    delete originalInvoice.createdAt;
    delete originalInvoice.updatedAt;
    delete originalInvoice.transactionId;
    delete originalInvoice.stripePaymentIntentId;

    const newInvoice = new Invoice({
      ...originalInvoice,
      status: "pending",
      paymentMethod: "Pending",
      amountPaid: 0,
      dueAmount: originalInvoice.grandTotal,
      paidAt: null,
    });

    await newInvoice.save();
    await logAuditAction("INVOICE_DUPLICATED", newInvoice._id, req.user?._id, { duplicatedFrom: id }, req.ip);

    res.status(201).json({
      success: true,
      message: "Invoice duplicated successfully",
      data: newInvoice,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};