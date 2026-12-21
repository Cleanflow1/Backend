const Business = require("../models/Business");
const Branch = require("../models/Branch");
const { signToken } = require("../utils/token");
const { resolveBusiness } = require("../utils/membership");

// POST /api/business/onboarding  (protected)
// Creates the owner's business profile, or updates it if they submit again (safe to retry).
exports.completeOnboarding = async (req, res) => {
  try {
    // Someone who joined a company's team cannot also set up a business of their own
    if (req.user.business) {
      return res
        .status(403)
        .json({
          message: "You are part of a team and cannot set up another business",
        });
    }

    const b = req.body;

    // Only these fields are read, so clients can't set `owner` or anything else
    const data = {
      name: b.name,
      tagline: b.tagline || "",
      phone: b.phone,
      email: b.email || "",
      address: b.address || "",
      location: b.location || "",
      logoUrl: b.logoUrl || "",
      businessTypes: [...new Set(b.businessTypes)], // remove duplicates
    };

    const business = await Business.findOneAndUpdate(
      { owner: req.user._id },
      { $set: data },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );

    // Every business needs at least one branch for orders and jobs to belong to. Create the main one from the
    // address given in onboarding, unless it already exists (onboarding can be submitted more than once).
    const hasBranch = await Branch.exists({ business: business._id });
    if (!hasBranch) {
      await Branch.create({
        business: business._id,
        name: business.location || "Main Branch",
        address: business.address,
        phone: business.phone,
        isDefault: true,
      });
    }

    const user = req.user;
    user.onboarded = true;
    if (user.role === "customer") user.role = "owner"; // admins keep their role
    await user.save();

    res.json({
      message: "Onboarding complete",
      business,
      user,
      token: signToken(user), // new token, because the role may have changed
    });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({
          message: "Your business is already being set up, please retry",
        });
    }
    if (err.name === "ValidationError") {
      return res.status(400).json({ message: err.message });
    }
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /api/business/me  (protected)
exports.getMyBusiness = async (req, res) => {
  try {
    // Works for owners and for invited team members (who see their company's profile)
    const found = await resolveBusiness(req.user);
    if (!found) {
      return res
        .status(404)
        .json({ message: "No business profile yet", code: "NOT_ONBOARDED" });
    }
    res.json({ business: found.business, access: found.access });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
