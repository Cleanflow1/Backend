const Customer = require("../models/Customer");
const { paginate } = require("../utils/pagination");
const escapeRegex = require("../utils/escapeRegex");

const pick = (source, keys) =>
  keys.reduce(
    (out, key) =>
      source[key] !== undefined ? { ...out, [key]: source[key] } : out,
    {},
  );

const FIELDS = ["name", "phone", "email", "address", "notes", "status"];

// GET /api/customers?search=&status=&page=&limit=
exports.listCustomers = async (req, res) => {
  try {
    const filter = { business: req.business._id };
    if (req.query.status) filter.status = req.query.status;

    if (req.query.search) {
      const rx = new RegExp(
        escapeRegex(String(req.query.search).trim().slice(0, 100)),
        "i",
      );
      filter.$or = [{ name: rx }, { phone: rx }, { email: rx }];
    }

    const result = await paginate(Customer, filter, req.query, {
      sort: { name: 1 },
    });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// POST /api/customers  (also used by "Add New" inside the New Order form)
exports.createCustomer = async (req, res) => {
  try {
    const customer = await Customer.create({
      ...pick(req.body, FIELDS),
      business: req.business._id,
    });
    res.status(201).json({ message: "Customer created", customer });
  } catch (err) {
    if (err.name === "ValidationError")
      return res.status(400).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /api/customers/:id
exports.getCustomer = async (req, res) => {
  try {
    const customer = await Customer.findOne({
      _id: req.params.id,
      business: req.business._id,
    });
    if (!customer)
      return res.status(404).json({ message: "Customer not found" });
    res.json({ customer });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// PATCH /api/customers/:id
exports.updateCustomer = async (req, res) => {
  try {
    const data = pick(req.body, FIELDS);
    if (Object.keys(data).length === 0)
      return res.status(400).json({ message: "Nothing to update" });

    const customer = await Customer.findOne({
      _id: req.params.id,
      business: req.business._id,
    });
    if (!customer)
      return res.status(404).json({ message: "Customer not found" });

    customer.set(data);
    await customer.save();
    res.json({ message: "Customer updated", customer });
  } catch (err) {
    if (err.name === "ValidationError")
      return res.status(400).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
