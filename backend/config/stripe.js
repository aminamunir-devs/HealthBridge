import Stripe from "stripe";

/**
 * One shared Stripe client.
 *
 * The secret key never leaves the server — the browser only ever sees the
 * publishable key and the Checkout URL Stripe gives us back.
 */
let stripeClient = null;

export const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is missing from .env");
  }

  if (!stripeClient) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY);
  }

  return stripeClient;
};

export const isStripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY);
