import rateLimit from "express-rate-limit";

/**
 * Slows down password guessing: 5 login attempts per IP every 15 minutes.
 *
 * Only failed logins count towards the limit, so someone signing in normally
 * on a shared network is never locked out by their colleagues.
 */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  message: {
    message: "Too many login attempts. Please try again in 15 minutes.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export default loginLimiter;
