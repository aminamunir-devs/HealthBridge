import Notification from "../models/Notification.js";
import Patient from "../models/Patient.js";
import User from "../models/User.js";
import { sendEmail } from "./sendEmail.js";
import { escapeHtml } from "./helpers.js";

/**
 * Finds the User account behind an invoice's patient.
 *
 * Same rule as the appointment notifications: Notification.recipient is
 * `ref: "User"`, and the email address lives on the User, not the profile.
 */
const resolvePatientUser = async (patientRef) => {
  const patientId = patientRef?._id || patientRef;
  if (!patientId) return null;

  const patient = await Patient.findById(patientId).select("name user").lean();
  if (!patient?.user) return null;

  const user = await User.findById(patient.user).select("email name").lean();
  if (!user) return null;

  return { id: user._id, email: user.email, name: patient.name || user.name };
};

const money = (value) => `$${Number(value || 0).toFixed(2)}`;

/** Sends an in-app notification plus an email. Never throws. */
const notify = async (invoice, { title, message, html }) => {
  try {
    const recipient = await resolvePatientUser(invoice.patient);
    if (!recipient) return;

    await Notification.create({
      recipient: recipient.id,
      title,
      message,
      type: "general",
    });

    if (recipient.email) {
      await sendEmail({
        to: recipient.email,
        subject: `${title} - HealthBridge`,
        html: `
          <h2>${escapeHtml(title)}</h2>
          <p>Dear <strong>${escapeHtml(recipient.name)}</strong>,</p>
          ${html}
        `,
      });
    }
  } catch (error) {
    // Billing must never fail because a notification did.
    console.error("Invoice notification failed:", error.message);
  }
};

export const notifyInvoiceCreated = (invoice) =>
  notify(invoice, {
    title: "Invoice Generated",
    message: `Invoice ${invoice.invoiceNumber} for ${money(invoice.grandTotal)} has been generated.`,
    html: `
      <p>A new invoice has been generated for your recent visit.</p>
      <ul>
        <li><strong>Invoice:</strong> ${escapeHtml(invoice.invoiceNumber)}</li>
        <li><strong>Amount:</strong> ${money(invoice.grandTotal)}</li>
        <li><strong>Due date:</strong> ${new Date(invoice.dueDate).toLocaleDateString()}</li>
      </ul>
      <p>You can view and pay this invoice from your HealthBridge portal.</p>
    `,
  });

export const notifyInvoicePaid = (invoice) =>
  notify(invoice, {
    title: "Payment Successful",
    message: `Payment of ${money(invoice.amountPaid)} received for invoice ${invoice.invoiceNumber}.`,
    html: `
      <p>Thank you — your payment has been received.</p>
      <ul>
        <li><strong>Invoice:</strong> ${escapeHtml(invoice.invoiceNumber)}</li>
        <li><strong>Paid:</strong> ${money(invoice.amountPaid)}</li>
        <li><strong>Balance:</strong> ${money(invoice.balanceDue)}</li>
      </ul>
    `,
  });

export const notifyPaymentFailed = (invoice) =>
  notify(invoice, {
    title: "Payment Failed",
    message: `Payment for invoice ${invoice.invoiceNumber} could not be processed.`,
    html: `
      <p>We could not process your payment for invoice
      <strong>${escapeHtml(invoice.invoiceNumber)}</strong>.</p>
      <p>No money has been taken. Please try again from your portal.</p>
    `,
  });
