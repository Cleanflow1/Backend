const Business = require("../models/Business");

// Use after `protect`. Loads the signed-in owner's business into req.business.
// Controllers must ALWAYS filter by req.business._id and never by an id sent by the client, otherwise one
// company could read another company's data just by guessing an id.
exports.requireBusiness = async (req, res, next) => {
  try {
    const business = await Business.findOne({ owner: req.user._id });
    if (!business) {
      return res
        .status(403)
        .json({ message: "Complete onboarding first", code: "NOT_ONBOARDED" });
    }
    req.business = business;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
