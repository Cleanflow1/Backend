const { resolveBusiness } = require("../utils/membership");

// Use after `protect`. Loads the signed-in user's business into req.business and their access level into
// req.access ('owner', 'admin' or 'user'). This works for owners and for invited team members alike.
//
// Controllers must ALWAYS filter by req.business._id and never by an id sent by the client, otherwise one
// company could read another company's data just by guessing an id.
exports.requireBusiness = async (req, res, next) => {
  try {
    const found = await resolveBusiness(req.user);
    if (!found) {
      return res
        .status(403)
        .json({ message: "Complete onboarding first", code: "NOT_ONBOARDED" });
    }
    req.business = found.business;
    req.access = found.access;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Use after requireBusiness: requireAccess('owner', 'admin') lets only those access levels through
exports.requireAccess =
  (...levels) =>
  (req, res, next) => {
    if (!levels.includes(req.access)) {
      return res
        .status(403)
        .json({ message: "You do not have permission to do this" });
    }
    next();
  };
