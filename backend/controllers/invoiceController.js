import mongoose from "mongoose";
import Invoice from "../models/Invoice.js";
import Appointment from "../models/Appointment.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import { escapeRegex } from "../utils/helpers.js";
import { getPagination, buildPaginationMeta } from "../utils/pagination.js";
import {
  notifyInvoiceCreated,
  notifyInvoicePaid,
} from "../utils/invoiceNotifications.js";
import { recordAudit } from "../utils/auditLog.js";


const buildAccessFilter = async (user) => {
  const role = String(user?.role || "").toLowerCase();

  if (role === "admin") return {};

  if (role === "doctor") {
    const doctor = await Doctor.findOne({ user: user._id }).select("_id").lean();
    return doctor ? { doctor: doctor._id } : null;
  }

  if (role === "patient") {
    const patient = await Patient.findOne({ user: user._id }).select("_id").lean();
    return patient ? { patient: patient._id } : null;
  }

  return null;
};

const populateInvoice = (query) =>
  query
    .populate("patient", "name contact age gender")
    .populate("doctor", "name specialization department")
    .populate("appointment", "date timeSlot reason status");


export const getInvoices = async (req, res) => {
  try {
    const accessFilter = await buildAccessFilter(req.user);
    if (!accessFilter) {
      return res.status(403).json({ success: false, message: "No billing access" });
    }

    const { search, status, paymentMethod, from, to, sort } = req.query;
    const { page, limit, skip } = getPagination(req.query);

    const query = { ...accessFilter };

    if (status) query.status = String(status).toLowerCase();
    if (paymentMethod) query["payments.method"] = paymentMethod;

    if (from || to) {
      query.invoiceDate = {};
      if (from) query.invoiceDate.$gte = new Date(from);
      if (to) query.invoiceDate.$lte = new Date(to);
    }

    if (search) {
      const textMatch = { $regex: escapeRegex(search), $options: "i" };

      
      const [patients, doctors] = await Promise.all([
        Patient.find({ name: textMatch }).select("_id").lean(),
        Doctor.find({ name: textMatch }).select("_id").lean(),
      ]);

      query.$or = [
        { invoiceNumber: textMatch },
        { patient: { $in: patients.map((p) => p._id) } },
        { doctor: { $in: doctors.map((d) => d._id) } },
      ];
    }

    const sortOptions = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      highest: { grandTotal: -1 },
      lowest: { grandTotal: 1 },
    };

    const [total, invoices] = await Promise.all([
      Invoice.countDocuments(query),
      populateInvoice(
        Invoice.find(query)
          .sort(sortOptions[sort] || sortOptions.newest)
          .skip(skip)
          .limit(limit)
      ).lean(),
    ]);

    res.json({
      success: true,
      data: invoices,
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (error) {
    console.error("Error fetching invoices:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/invoices/:id
 */
export const getInvoiceById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid invoice id" });
    }

    const accessFilter = await buildAccessFilter(req.user);
    if (!accessFilter) {
      return res.status(403).json({ success: false, message: "No billing access" });
    }

    const invoice = await populateInvoice(
      Invoice.findOne({ _id: req.params.id, ...accessFilter })
    ).lean();

    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    res.json({ success: true, data: invoice });
  } catch (error) {
    console.error("Error fetching invoice:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Called automatically when a medical record is created, i.e. when the
 * appointment is completed. Takes the appointment id and nothing else.
 */
export const createInvoiceForAppointment = async (appointmentId) => {
  try {
    const existing = await Invoice.findOne({ appointment: appointmentId }).lean();
    if (existing) return existing; // never bill the same visit twice

    const appointment = await Appointment.findById(appointmentId)
      .populate("doctor", "name consultationFee")
      .lean();

    if (!appointment) {
      console.warn(`Cannot invoice: appointment ${appointmentId} not found`);
      return null;
    }

    const fee = appointment.doctor?.consultationFee ?? 100;

    const invoice = new Invoice({
      appointment: appointment._id,
      patient: appointment.patient,
      doctor: appointment.doctor?._id || appointment.doctor,
      items: [
        {
          description: `Consultation - Dr. ${appointment.doctor?.name || "Doctor"}`,
          category: "Consultation",
          quantity: 1,
          unitPrice: fee,
        },
      ],
    });

    await invoice.save();

    await recordAudit({
      action: "invoice.auto_generated",
      entityType: "Invoice",
      entityId: invoice._id,
      entityLabel: invoice.invoiceNumber,
      details: { appointment: String(appointmentId), grandTotal: invoice.grandTotal },
    });

    await notifyInvoiceCreated(invoice);

    return invoice;
  } catch (error) {
    console.error("Error creating auto-invoice:", error.message);
    return null;
  }
};

/**
 * POST /api/invoices  (Admin)
 * Manual invoice creation.
 */
export const createInvoice = async (req, res) => {
  try {
    const {
      patient,
      doctor,
      appointment,
      items,
      taxRate,
      discountType,
      discountValue,
      dueDate,
      notes,
    } = req.body;

    if (!patient || !doctor) {
      return res
        .status(400)
        .json({ success: false, message: "Patient and doctor are required" });
    }

    const invoice = new Invoice({
      patient,
      doctor,
      appointment,
      items,
      taxRate,
      discountType,
      discountValue,
      dueDate,
      notes,
    });

    await invoice.save();

    await recordAudit({
      req,
      action: "invoice.created",
      entityType: "Invoice",
      entityId: invoice._id,
      entityLabel: invoice.invoiceNumber,
      details: { grandTotal: invoice.grandTotal, manual: true },
    });

    res.status(201).json({ success: true, data: invoice });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/invoices/:id  (Admin)
 * Editing is only allowed while nothing has been paid.
 */
export const updateInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    if (invoice.amountPaid > 0) {
      return res.status(400).json({
        success: false,
        message: "Cannot edit an invoice that has payments against it",
      });
    }

    const editable = [
      "items",
      "taxRate",
      "discountType",
      "discountValue",
      "dueDate",
      "notes",
    ];

    editable.forEach((field) => {
      if (req.body[field] !== undefined) invoice[field] = req.body[field];
    });

    await invoice.save(); // re-runs the totals hook

    await recordAudit({
      req,
      action: "invoice.updated",
      entityType: "Invoice",
      entityId: invoice._id,
      entityLabel: invoice.invoiceNumber,
      details: { grandTotal: invoice.grandTotal },
    });

    res.json({ success: true, data: invoice });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/invoices/:id/payments  (Admin)
 * Records an offline payment. Send less than the balance for a partial one —
 * the model works out whether that makes the invoice partially_paid or paid.
 */
export const recordPayment = async (req, res) => {
  try {
    const { amount, method, transactionId, note } = req.body;

    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    if (["cancelled", "refunded"].includes(invoice.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot take payment on a ${invoice.status} invoice`,
      });
    }

    const paymentAmount = Number(amount);
    if (!paymentAmount || paymentAmount <= 0) {
      return res
        .status(400)
        .json({ success: false, message: "Payment amount must be greater than zero" });
    }

    if (paymentAmount > invoice.balanceDue) {
      return res.status(400).json({
        success: false,
        message: `Payment exceeds the balance due of ${invoice.balanceDue}`,
      });
    }

    invoice.payments.push({
      amount: paymentAmount,
      method: method || "Cash",
      transactionId,
      note,
      recordedBy: req.user._id,
    });

    await invoice.save();

    await recordAudit({
      req,
      action: "invoice.payment_recorded",
      entityType: "Invoice",
      entityId: invoice._id,
      entityLabel: invoice.invoiceNumber,
      details: {
        amount: paymentAmount,
        method: method || "Cash",
        transactionId,
        balanceAfter: invoice.balanceDue,
      },
    });

    if (invoice.status === "paid") {
      await notifyInvoicePaid(invoice);
    }

    res.json({ success: true, data: invoice, message: "Payment recorded" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/invoices/:id/cancel  (Admin)
 */
export const cancelInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    if (invoice.amountPaid > 0) {
      return res.status(400).json({
        success: false,
        message: "Refund the payments before cancelling this invoice",
      });
    }

    invoice.status = "cancelled";
    await invoice.save();

    await recordAudit({
      req,
      action: "invoice.cancelled",
      entityType: "Invoice",
      entityId: invoice._id,
      entityLabel: invoice.invoiceNumber,
      details: { grandTotal: invoice.grandTotal },
    });

    res.json({ success: true, data: invoice, message: "Invoice cancelled" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/invoices/:id/refund  (Admin)
 * Records the refund against the invoice. Refunding the money itself through
 * Stripe is handled separately.
 */
export const refundInvoice = async (req, res) => {
  try {
    const { note } = req.body;

    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    if (invoice.amountPaid <= 0) {
      return res
        .status(400)
        .json({ success: false, message: "Nothing has been paid on this invoice" });
    }

    invoice.status = "refunded";
    invoice.notes = [invoice.notes, note].filter(Boolean).join("\n");

    await invoice.save();

    await recordAudit({
      req,
      action: "invoice.refunded",
      entityType: "Invoice",
      entityId: invoice._id,
      entityLabel: invoice.invoiceNumber,
      details: { amount: invoice.amountPaid, note },
    });

    res.json({ success: true, data: invoice, message: "Invoice marked as refunded" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * DELETE /api/invoices/:id  (Admin)
 * Only unpaid invoices can be deleted; everything else must be cancelled so
 * the record survives for auditing.
 */
export const deleteInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    if (invoice.amountPaid > 0) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete an invoice with payments. Cancel or refund it instead.",
      });
    }

    await invoice.deleteOne();

    await recordAudit({
      req,
      action: "invoice.deleted",
      entityType: "Invoice",
      entityId: invoice._id,
      entityLabel: invoice.invoiceNumber,
      details: { grandTotal: invoice.grandTotal },
    });

    res.json({ success: true, message: "Invoice deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
