import Invoice from "../models/Invoice.js";
import Patient from "../models/Patient.js";
import { getStripe } from "../config/stripe.js";
import { notifyInvoicePaid, notifyPaymentFailed } from "../utils/invoiceNotifications.js";
import { recordAudit } from "../utils/auditLog.js";

const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

/**
 * POST /api/invoices/:id/checkout
 *
 * Creates a Stripe Checkout Session and returns its URL. The browser then
 * redirects there — card details are typed on Stripe's own page, never ours,
 * which is what keeps this PCI-compliant.
 */
export const createCheckoutSession = async (req, res) => {
  try {
    const stripe = getStripe();

    const invoice = await Invoice.findById(req.params.id).populate("patient", "name user");
    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    // A patient may only pay their own invoice.
    const role = String(req.user.role || "").toLowerCase();
    if (role === "patient") {
      const patient = await Patient.findOne({ user: req.user._id }).select("_id").lean();
      if (!patient || String(patient._id) !== String(invoice.patient._id)) {
        return res.status(403).json({ success: false, message: "Not your invoice" });
      }
    }

    if (invoice.balanceDue <= 0) {
      return res
        .status(400)
        .json({ success: false, message: "This invoice has nothing left to pay" });
    }

    if (["cancelled", "refunded"].includes(invoice.status)) {
      return res
        .status(400)
        .json({ success: false, message: `Cannot pay a ${invoice.status} invoice` });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      // Must match what the Stripe account supports — this one is US/USD.
      // Stripe works in the smallest unit, so dollars become cents.
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: `Invoice ${invoice.invoiceNumber}`,
              description: `Medical services for ${invoice.patient?.name || "patient"}`,
            },
            unit_amount: Math.round(invoice.balanceDue * 100),
          },
          quantity: 1,
        },
      ],
      // The webhook reads this back to know which invoice was paid.
      metadata: { invoiceId: String(invoice._id) },
      success_url: `${CLIENT_URL}/billing?payment=success&invoice=${invoice.invoiceNumber}`,
      cancel_url: `${CLIENT_URL}/billing?payment=cancelled`,
    });

    invoice.stripe = { ...invoice.stripe, sessionId: session.id };
    await invoice.save();

    await recordAudit({
      req,
      action: "invoice.checkout_started",
      entityType: "Invoice",
      entityId: invoice._id,
      entityLabel: invoice.invoiceNumber,
      details: { amount: invoice.balanceDue, sessionId: session.id },
    });

    res.json({ success: true, url: session.url, sessionId: session.id });
  } catch (error) {
    console.error("Stripe checkout error:", error.message);
    res.status(500).json({ success: false, message: "Could not start checkout" });
  }
};

/**
 * POST /api/invoices/webhook/stripe
 *
 * Stripe calls this directly — there is no logged-in user, so the signature
 * is what proves the request is genuine. app.js gives this route the RAW body
 * (before express.json) because any reformatting breaks that signature.
 */
export const handleStripeWebhook = async (req, res) => {
  const signature = req.headers["stripe-signature"];
  let event;

  try {
    const stripe = getStripe();
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (error) {
    console.error("Stripe webhook signature failed:", error.message);
    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        await markInvoicePaid(session);
        break;
      }

      case "checkout.session.expired":
      case "payment_intent.payment_failed": {
        const object = event.data.object;
        await markPaymentFailed(object);
        break;
      }

      default:
        // Stripe sends many event types; ignoring the rest is normal.
        break;
    }

    // Always 200 on success, or Stripe keeps retrying.
    res.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook handling error:", error.message);
    res.status(500).json({ received: false });
  }
};

const markInvoicePaid = async (session) => {
  const invoiceId = session.metadata?.invoiceId;
  if (!invoiceId) return;

  const invoice = await Invoice.findById(invoiceId);
  if (!invoice) return;

  // Stripe can deliver the same event twice. Without this guard a retry would
  // add a second payment and the invoice would look overpaid.
  const alreadyRecorded = invoice.payments.some(
    (payment) => payment.transactionId === session.payment_intent
  );
  if (alreadyRecorded) return;

  invoice.payments.push({
    amount: session.amount_total / 100,
    method: "Stripe",
    transactionId: session.payment_intent,
    note: "Paid online via Stripe Checkout",
  });

  invoice.stripe = {
    ...invoice.stripe,
    sessionId: session.id,
    paymentIntentId: session.payment_intent,
  };

  await invoice.save(); // the save hook recalculates status

  // No `req` here — Stripe called us, there is no logged-in user.
  await recordAudit({
    action: "invoice.paid_online",
    entityType: "Invoice",
    entityId: invoice._id,
    entityLabel: invoice.invoiceNumber,
    details: {
      amount: session.amount_total / 100,
      paymentIntent: session.payment_intent,
    },
  });

  await notifyInvoicePaid(invoice);
};

const markPaymentFailed = async (object) => {
  const invoiceId = object.metadata?.invoiceId;
  if (!invoiceId) return;

  const invoice = await Invoice.findById(invoiceId);
  if (!invoice || invoice.amountPaid > 0) return;

  invoice.status = "failed";
  await invoice.save();

  await recordAudit({
    action: "invoice.payment_failed",
    entityType: "Invoice",
    entityId: invoice._id,
    entityLabel: invoice.invoiceNumber,
    details: { reason: object.last_payment_error?.message || "Payment not completed" },
  });

  await notifyPaymentFailed(invoice);
};

/**
 * POST /api/invoices/:id/stripe-refund  (Admin)
 * Refunds the money through Stripe and updates the invoice.
 */
export const refundStripePayment = async (req, res) => {
  try {
    const stripe = getStripe();

    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    if (!invoice.stripe?.paymentIntentId) {
      return res.status(400).json({
        success: false,
        message: "This invoice was not paid through Stripe",
      });
    }

    const refund = await stripe.refunds.create({
      payment_intent: invoice.stripe.paymentIntentId,
    });

    invoice.status = "refunded";
    invoice.notes = [invoice.notes, `Stripe refund ${refund.id}`]
      .filter(Boolean)
      .join("\n");

    await invoice.save();

    await recordAudit({
      req,
      action: "invoice.stripe_refunded",
      entityType: "Invoice",
      entityId: invoice._id,
      entityLabel: invoice.invoiceNumber,
      details: { refundId: refund.id, amount: refund.amount / 100 },
    });

    res.json({ success: true, data: invoice, message: "Refund issued" });
  } catch (error) {
    console.error("Stripe refund error:", error.message);
    res.status(500).json({ success: false, message: "Refund failed" });
  }
};
