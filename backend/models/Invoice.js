import mongoose from 'mongoose';
import Counter from './Counter.js';


const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;


const invoiceItemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Consultation', 'Treatment', 'Lab Test', 'Medicine', 'Procedure', 'Other'],
      default: 'Other',
    },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    total: { type: Number, default: 0 }, 
  },
  { _id: false }
);


const paymentSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true, min: 0 },
    method: {
      type: String,
      enum: ['Cash', 'Bank Transfer', 'Cheque', 'POS', 'Card', 'Stripe', 'Other'],
      required: true,
    },
    transactionId: { type: String, trim: true }, 
    receiptUrl: { type: String, trim: true },
    note: { type: String, trim: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    paidAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      unique: true,
      index: true,
      
    },

    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },

    items: {
      type: [invoiceItemSchema],
      validate: {
        validator: (items) => items.length > 0,
        message: 'An invoice needs at least one item',
      },
    },

    
    subtotal: { type: Number, default: 0 },

    taxRate: { type: Number, default: 0, min: 0, max: 100 },
    taxAmount: { type: Number, default: 0 },

    discountType: { type: String, enum: ['amount', 'percent'], default: 'amount' },
    discountValue: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0 },

    grandTotal: { type: Number, default: 0 },
    amountPaid: { type: Number, default: 0 },
    balanceDue: { type: Number, default: 0 },

    status: {
      type: String,
      enum: [
        'pending',
        'partially_paid',
        'paid',
        'failed',
        'refunded',
        'cancelled',
        'overdue',
      ],
      default: 'pending',
      lowercase: true, 
    },

    payments: [paymentSchema],

    // Set by the Stripe flow. Secret keys never live here — server
    stripe: {
      sessionId: { type: String, trim: true },
      paymentIntentId: { type: String, trim: true },
      receiptUrl: { type: String, trim: true },
    },

    invoiceDate: { type: Date, default: Date.now },
    dueDate: {
      type: Date,
      default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    },

    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

/**
 * Give the invoice its number before validation runs, so `unique` is checked
 * against a real value. Format: INV-2026-00001, restarting each year.
 */
// Mongoose 7+ does NOT pass `next` to an async middleware function — you
// finish by returning and fail by throwing. Taking a `next` parameter here
// and calling it throws "next is not a function".
invoiceSchema.pre('validate', async function () {
  if (this.invoiceNumber) return;

  const year = new Date().getFullYear();
  const seq = await Counter.getNext(`invoice-${year}`);
  this.invoiceNumber = `INV-${year}-${String(seq).padStart(5, '0')}`;
});

/**
 * All the arithmetic lives here, so no controller can ever save an invoice
 * whose totals disagree with its line items.
 */
// Like the hook above, this takes no `next`. Mongoose 9 middleware finishes
// by returning; a `next` parameter is simply undefined.
invoiceSchema.pre('save', function () {
  this.items.forEach((item) => {
    item.total = round2(item.quantity * item.unitPrice);
  });

  this.subtotal = round2(this.items.reduce((sum, item) => sum + item.total, 0));

  this.discountAmount =
    this.discountType === 'percent'
      ? round2((this.subtotal * this.discountValue) / 100)
      : round2(this.discountValue);

  // Never discount below zero.
  this.discountAmount = Math.min(this.discountAmount, this.subtotal);

  const taxable = this.subtotal - this.discountAmount;
  this.taxAmount = round2((taxable * this.taxRate) / 100);

  this.grandTotal = round2(taxable + this.taxAmount);

  this.amountPaid = round2(
    this.payments.reduce((sum, payment) => sum + payment.amount, 0)
  );
  this.balanceDue = round2(this.grandTotal - this.amountPaid);

  // Statuses below are set explicitly elsewhere and must not be overwritten
  // by the payment maths.
  const manualStatuses = ['cancelled', 'refunded', 'failed'];

  if (!manualStatuses.includes(this.status)) {
    if (this.amountPaid <= 0) {
      const overdue = this.dueDate && this.dueDate < new Date();
      this.status = overdue ? 'overdue' : 'pending';
    } else if (this.balanceDue > 0) {
      this.status = 'partially_paid';
    } else {
      this.status = 'paid';
    }
  }
});

// Common lookups: a patient's invoice list, and admin filtering by status.
invoiceSchema.index({ patient: 1, createdAt: -1 });
invoiceSchema.index({ status: 1 });

export default mongoose.model('Invoice', invoiceSchema);
