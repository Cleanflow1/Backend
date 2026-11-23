const User = require("../models/User");

const createSignupHandler = (role) => async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    const exists = await User.findOne({ email });
    if (exists) {
      return res.status(409).json({ message: "Email already registered" });
    }

    const user = await User.create({
      name,
      email,
      phone,
      password,
      role,
      status: role === "cleaner" ? "pending" : "active",
    });

    const message =
      role === "cleaner"
        ? "Sign-up successful. Your account is awaiting admin approval."
        : "Sign-up successful. You can now log in.";

    res.status(201).json({ message, user });
  } catch (err) {
    // Two requests with the same email at the same moment can slip past findOne
    if (err.code === 11000) {
      return res.status(409).json({ message: "Email already registered" });
    }
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.signupCustomer = createSignupHandler("customer");
exports.signupCleaner = createSignupHandler("cleaner");
