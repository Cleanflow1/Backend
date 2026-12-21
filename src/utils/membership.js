const Business = require("../models/Business");

// Finds the business a signed-in user works in, and what level of access they have there:
//   team member (accepted an invitation) -> the business they were invited to, with their invited access
//   owner                                -> the business they own
// Returns null when the user has no business yet (for example, still on the onboarding page).
exports.resolveBusiness = async (user) => {
  if (user.business) {
    const business = await Business.findById(user.business);
    return business
      ? { business, access: user.businessAccess || "user" }
      : null;
  }
  const business = await Business.findOne({ owner: user._id });
  return business ? { business, access: "owner" } : null;
};
