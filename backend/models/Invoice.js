import mongoose from "mongoose";

// Item Sub-Schema
const itemSchema = new mongoose.Schema({
  description: { type: String, default: "Medical Service" },
  quantity: { type: Number, default: 1 },
  unitPrice: { type: Number, default: 0 },
  amount: { type: Number, default: 0 },
});

// Main Invoice Schema
const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { 
      type: String, 
      unique: true 
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
    },
    // Dynamic Doctor Ref (Supports both Doctor Profile and Direct User IDs)
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "doctorModel",
      default: null,
    },
    doctorModel: {
      type: String,
      enum: ["Doctor", "User"],
      default: "Doctor",
    },
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },
    items: [itemSchema],

    // Financial Breakdown
    subtotal: { type: Number, default: 0 },
    taxPercentage: { type: Number, default: 5 },
    taxAmount: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
    grandTotal: { type: Number, default: 0 },
    amountPaid: { type: Number, default: 0 },
    dueAmount: { type: Number, default: 0 },

    // Fully Expanded Ticket 7 Statuses
    status: {
      type: String,
      enum: ["pending", "paid", "partially_paid", "failed", "refunded", "cancelled", "overdue"],
      default: "pending",
    },
    paymentMethod: {
      type: String,
      default: "Pending",
    },
    
    // Dates & Ticket Metadata
    dueDate: { type: Date },
    notes: { type: String, default: "" },
    stripePaymentIntentId: { type: String, default: "" },
    transactionId: { type: String, default: "" },
    stripeReceiptUrl: { type: String, default: "" },
    paidAt: { type: Date },
    refundReason: { type: String, default: "" },
  },
  { timestamps: true }
);

// Pre-save Middleware: Calculations, Due Date & Auto-numbering
invoiceSchema.pre("save", function () {
  // 1. Calculate items subtotal
  if (this.items && this.items.length > 0) {
    this.items.forEach((item) => {
      item.amount = item.quantity * item.unitPrice;
    });

    const calculatedSubtotal = this.items.reduce((sum, item) => sum + item.amount, 0);
    this.subtotal = calculatedSubtotal;
  }

  // 2. Calculate tax and grand total
  this.taxAmount = Number((this.subtotal * ((this.taxPercentage || 0) / 100)).toFixed(2));
  const calculatedGrandTotal = this.subtotal + this.taxAmount - (this.discountAmount || 0);

  this.grandTotal = Math.max(0, calculatedGrandTotal);
  this.amount = this.grandTotal;

  // 3. Dynamic Due Amount & Partial Payment Status
  this.dueAmount = Math.max(0, this.grandTotal - (this.amountPaid || 0));

  if (this.status !== "cancelled" && this.status !== "refunded" && this.status !== "failed") {
    if (this.dueAmount === 0 && this.grandTotal > 0) {
      this.status = "paid";
    } else if (this.amountPaid > 0 && this.dueAmount > 0) {
      this.status = "partially_paid";
    }
  }

  // 4. Default Due Date (7 days from creation if unset)
  if (!this.dueDate) {
    const defaultDue = new Date();
    defaultDue.setDate(defaultDue.getDate() + 7);
    this.dueDate = defaultDue;
  }

  // 5. Auto-generate readable invoice number
  if (!this.invoiceNumber) {
    const randomHex = Math.random().toString(36).substring(2, 8).toUpperCase();
    this.invoiceNumber = `INV-${randomHex}`;
  }
});

const Invoice = mongoose.models.Invoice || mongoose.model("Invoice", invoiceSchema);

export default Invoice;