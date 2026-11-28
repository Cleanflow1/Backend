const crypto = require("crypto");

const OTP_TTL_MS = 10 * 60 * 1000; // a code is valid for 10 minutes
const MAX_OTP_ATTEMPTS = 5; // wrong guesses allowed before a new code is required
const RESEND_COOLDOWN_MS = 60 * 1000; // at most one code per minute per account

// randomInt is cryptographically secure (Math.random is not safe for codes)
const generateOtp = () => String(crypto.randomInt(0, 1000000)).padStart(6, "0");

// A 6-digit code has only a million possibilities, so a plain hash could be reversed instantly if the
// database leaked. Mixing in the server secret (JWT_SECRET) means the hashes are useless without it.
const hashOtp = (email, otp) =>
  crypto
    .createHmac("sha256", process.env.JWT_SECRET)
    .update(`${email}:${otp}`)
    .digest("hex");

// Constant-time comparison
const safeEqual = (a, b) => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

module.exports = {
  OTP_TTL_MS,
  MAX_OTP_ATTEMPTS,
  RESEND_COOLDOWN_MS,
  generateOtp,
  hashOtp,
  safeEqual,
};
