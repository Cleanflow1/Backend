const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const { sendEmail } = require("../utils/mailer");
const { otpEmail } = require("../utils/emailTemplates");
const {
  OTP_TTL_MS,
  MAX_OTP_ATTEMPTS,
  RESEND_COOLDOWN_MS,
  generateOtp,
  hashOtp,
  safeEqual,
} = require("../utils/otp");

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

// Saves a fresh code on the user (replacing any older one) and emails it. A failed email is logged,
// never thrown, because the account is already saved and the user can ask for another code.
const issueOtp = async (user) => {
  const otp = generateOtp();

  user.emailOtpHash = hashOtp(user.email, otp);
  user.emailOtpExpires = new Date(Date.now() + OTP_TTL_MS);
  user.emailOtpAttempts = 0;
  await user.save();

  // Local development without Brevo configured: print the code so you can still test the flow
  if (!process.env.BREVO_API_KEY) {
    console.log(`[dev] Verification code for ${user.email}: ${otp}`);
  }

  const { subject, html } = otpEmail({
    name: user.name,
    otp,
    minutes: OTP_TTL_MS / 60000,
  });
  sendEmail({ to: user.email, subject, html }).catch((err) =>
    console.error("Verification email failed:", err.message),
  );
};

// POST /api/auth/signup
exports.signup = async (req, res) => {
  try {
    // Only email + password are read. Role and status are always set by the server.
    const { email, password } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      const message =
        existing.authProvider === "google"
          ? 'This email is registered with Google. Please use "Continue with Google".'
          : "Email already registered. If you have not verified it yet, request a new verification code.";
      return res.status(409).json({ message });
    }

    const user = new User({ email, password, authProvider: "local" });
    await issueOtp(user);

    // No token yet: the user must verify their email first
    res.status(201).json({
      message:
        "Account created. We sent a 6-digit verification code to your email.",
      user,
    });
  } catch (err) {
    // Two requests with the same email at the same moment can slip past findOne
    if (err.code === 11000) {
      return res.status(409).json({ message: "Email already registered" });
    }
    if (err.name === "ValidationError") {
      return res.status(400).json({ message: err.message });
    }
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/auth/verify-email  { email, otp }
exports.verifyEmail = async (req, res) => {
  try {
    const { email, otp } = req.body;

    // The attempt counter goes up BEFORE the code is checked, in one atomic database step. That way
    // parallel requests can't squeeze in extra guesses, and only MAX_OTP_ATTEMPTS guesses are ever possible.
    const user = await User.findOneAndUpdate(
      {
        email,
        authProvider: "local",
        emailVerified: false,
        emailOtpExpires: { $gt: new Date() },
        emailOtpAttempts: { $lt: MAX_OTP_ATTEMPTS },
      },
      { $inc: { emailOtpAttempts: 1 } },
      { new: true },
    ).select("+emailOtpHash +emailOtpExpires +emailOtpAttempts");

    // Unknown email, already verified, expired, or out of attempts: one message for all of them
    if (!user || !user.emailOtpHash) {
      return res.status(400).json({
        message:
          "This code is invalid or has expired. Please request a new one.",
      });
    }

    if (!safeEqual(hashOtp(email, otp), user.emailOtpHash)) {
      const left = MAX_OTP_ATTEMPTS - user.emailOtpAttempts;
      return res.status(400).json({
        message:
          left > 0
            ? `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.`
            : "Too many incorrect attempts. Please request a new code.",
      });
    }

    if (user.status === "suspended") {
      return res
        .status(403)
        .json({ message: "Your account has been suspended" });
    }

    user.emailVerified = true;
    user.emailOtpHash = undefined; // single use
    user.emailOtpExpires = undefined;
    user.emailOtpAttempts = undefined;
    await user.save();

    res.json({
      message: "Email verified successfully",
      token: signToken(user), // signed in straight after verifying
      user,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/auth/resend-verification  { email }
exports.resendVerification = async (req, res) => {
  try {
    const user = await User.findOne({ email: req.body.email }).select(
      "+emailOtpExpires",
    );

    if (user && user.authProvider === "local" && !user.emailVerified) {
      // The expiry time tells us when the last code was sent
      const lastSent = user.emailOtpExpires
        ? user.emailOtpExpires.getTime() - OTP_TTL_MS
        : 0;
      if (Date.now() - lastSent >= RESEND_COOLDOWN_MS) {
        await issueOtp(user);
      }
    }

    // Same answer whether or not the email exists, so this can't be used to discover who has an account
    res.json({
      message:
        "If that email is waiting for verification, a new code has been sent.",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/auth/google  { credential }  (the ID token from Google's button)
exports.googleAuth = async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential)
      return res.status(400).json({ message: "Missing credential" });

    // Verifies signature, expiry, and that the token was issued for YOUR client ID
    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      payload = ticket.getPayload();
    } catch {
      return res.status(401).json({ message: "Invalid Google token" });
    }

    const { sub, name, picture } = payload;
    const email = payload.email?.toLowerCase();

    if (!email || !payload.email_verified) {
      return res.status(401).json({ message: "Google email not verified" });
    }

    let user = await User.findOne({ $or: [{ googleId: sub }, { email }] });
    let isNewUser = false;

    if (!user) {
      user = await User.create({
        email,
        name,
        avatar: picture,
        googleId: sub,
        authProvider: "google",
        emailVerified: true,
      });
      isNewUser = true;
    } else {
      if (user.status === "suspended") {
        return res
          .status(403)
          .json({ message: "Your account has been suspended" });
      }

      if (!user.googleId) {
        // If the email/password account was never verified, whoever set its password may not own the
        // email. Google has just verified the owner, so link Google and remove the unverified password.
        // A verified account keeps its password.
        const wasVerified = user.emailVerified;
        user.googleId = sub;
        user.emailVerified = true;
        user.emailOtpHash = undefined;
        user.emailOtpExpires = undefined;
        user.emailOtpAttempts = undefined;
        if (!user.name) user.name = name;
        if (!user.avatar) user.avatar = picture;
        if (!wasVerified) {
          user.password = undefined;
          user.authProvider = "google";
        }
        await user.save();
      }
    }

    res.status(isNewUser ? 201 : 200).json({
      message: isNewUser
        ? "Account created successfully"
        : "Signed in successfully",
      token: signToken(user),
      user,
      isNewUser,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ message: "Account already exists, please try again" });
    }
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
