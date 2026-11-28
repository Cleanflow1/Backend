const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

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
          : "Email already registered";
      return res.status(409).json({ message });
    }

    const user = await User.create({ email, password, authProvider: "local" });

    res.status(201).json({
      message: "Account created successfully",
      token: signToken(user),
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
        // Someone signed up with this email + a password before. That email was never verified, so the
        // password could have been set by somebody other than the real owner. Google has just verified
        // the owner, so link the Google account and remove the unverified password.
        const wasVerified = user.emailVerified;
        user.googleId = sub;
        user.emailVerified = true;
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
