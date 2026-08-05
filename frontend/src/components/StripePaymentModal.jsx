import { useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  CardElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";

const PUBLIC_KEY =
  "pk_test_51U13SYCIsuwkIv0BcHC45Q6njVuC0xJ9uOAJl5BJO3RDEWlpBB6RuAhzjWlmnya0IwULOYlQGo1WxcmTDnieSCuc00AAIYvt0p";

const getStripeKey = () => {
  if (typeof import.meta !== "undefined" && import.meta.env) {
    return (
      import.meta.env.VITE_STRIPE_PUBLIC_KEY ||
      import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ||
      PUBLIC_KEY
    );
  }
  return PUBLIC_KEY;
};

const stripePromise = loadStripe(getStripeKey());

const cardElementOptions = {
  hidePostalCode: true,
  style: {
    base: {
      fontSize: "16px",
      color: "#1f2937",
      fontFamily: "Inter, sans-serif",
      "::placeholder": {
        color: "#9ca3af",
      },
    },
    invalid: {
      color: "#ef4444",
      iconColor: "#ef4444",
    },
  },
};

const CheckoutForm = ({ invoice, onSuccess, onClose }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const payableAmount = Number(invoice?.grandTotal || invoice?.amount || 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    if (payableAmount <= 0) {
      setErrorMsg("Invoice amount must be greater than $0.00 to process payment.");
      return;
    }

    setLoading(true);
    setErrorMsg("");

    try {
      const token = localStorage.getItem("token");

      // 1. Create PaymentIntent
      const res = await fetch(`/api/invoices/${invoice._id}/stripe-intent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Payment initialization failed");

      // 2. Confirm Card Payment with Stripe
      const result = await stripe.confirmCardPayment(data.clientSecret, {
        payment_method: {
          card: elements.getElement(CardElement),
          billing_details: {
            name: invoice.patient?.name || "Patient",
            email: invoice.patient?.email || "patient@example.com",
          },
        },
      });

      if (result.error) {
        setErrorMsg(result.error.message);
      } else if (result.paymentIntent.status === "succeeded") {
        
        // 3. Update Database via dedicated confirmation endpoint
        await fetch(`/api/invoices/${invoice._id}/confirm-stripe-payment`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            paymentIntentId: result.paymentIntent.id,
          }),
        });

        // 4. Trigger UI Refresh and Close
        onSuccess();
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="p-3 border border-gray-300 rounded-md bg-white focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition-all">
        <CardElement options={cardElementOptions} />
      </div>

      {errorMsg && (
        <p className="text-red-500 text-xs font-medium">{errorMsg}</p>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg text-sm font-medium transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!stripe || loading}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm disabled:opacity-50 transition-colors"
        >
          {loading ? "Processing..." : `Pay $${payableAmount.toFixed(2)}`}
        </button>
      </div>
    </form>
  );
};

export default function StripePaymentModal({ invoice, onClose, onSuccess }) {
  if (!invoice) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
        <div className="flex justify-between items-center border-b pb-3">
          <h3 className="font-bold text-gray-800 text-lg">
            Secure Online Checkout
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 font-bold text-lg"
          >
            ✕
          </button>
        </div>
        <p className="text-sm text-gray-600">
          Paying Invoice:{" "}
          <span className="font-mono font-semibold">
            #{invoice?._id ? invoice._id.toString().substring(0, 8) : "N/A"}
          </span>
        </p>

        <Elements stripe={stripePromise}>
          <CheckoutForm
            invoice={invoice}
            onSuccess={onSuccess}
            onClose={onClose}
          />
        </Elements>
      </div>
    </div>
  );
}