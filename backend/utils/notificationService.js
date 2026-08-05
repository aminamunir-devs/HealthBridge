import nodemailer from "nodemailer";

// Nodemailer Transporter Configuration
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.mailtrap.io",
  port: process.env.SMTP_PORT || 2525,
  auth: {
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
  },
});

/**
 * Dispatch Multi-Channel Notifications (Email / In-App Log)
 */
export const sendInvoiceNotification = async ({ type, recipientEmail, patientName, invoice }) => {
  try {
    if (!recipientEmail) return;

    let subject = "";
    let body = "";

    switch (type) {
      case "INVOICE_CREATED":
        subject = `New Invoice Generated: #${invoice.invoiceNumber}`;
        body = `Hello ${patientName},\n\nAn invoice (#${invoice.invoiceNumber}) for $${invoice.grandTotal} has been generated.\nDue Date: ${new Date(invoice.dueDate).toLocaleDateString()}\n\nPlease log in to pay online.`;
        break;

      case "PAYMENT_SUCCESSFUL":
        subject = `Payment Confirmation: Invoice #${invoice.invoiceNumber}`;
        body = `Hello ${patientName},\n\nWe have received your payment of $${invoice.amountPaid} for Invoice #${invoice.invoiceNumber}.\nStatus: PAID.\n\nThank you!`;
        break;

      case "PAYMENT_FAILED":
        subject = `Payment Failed: Invoice #${invoice.invoiceNumber}`;
        body = `Hello ${patientName},\n\nYour online payment attempt for Invoice #${invoice.invoiceNumber} failed. Please try again or contact support.`;
        break;

      case "REFUND_CONFIRMED":
        subject = `Refund Processed: Invoice #${invoice.invoiceNumber}`;
        body = `Hello ${patientName},\n\nA refund has been processed for Invoice #${invoice.invoiceNumber}.\nReason: ${invoice.refundReason || "Customer request"}.`;
        break;

      default:
        return;
    }

    // Send Email
    await transporter.sendMail({
      from: `"HealthBridge Billing" <${process.env.FROM_EMAIL || "billing@healthbridge.com"}>`,
      to: recipientEmail,
      subject,
      text: body,
    });

    console.log(`✉️ Notification [${type}] sent to ${recipientEmail}`);
  } catch (error) {
    console.error(`❌ Failed to send notification [${type}]:`, error.message);
  }
};