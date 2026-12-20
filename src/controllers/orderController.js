const Order = require("../models/Order");
const Customer = require("../models/Customer");
const Branch = require("../models/Branch");
const Staff = require("../models/Staff");
const { nextNumber } = require("../utils/counters");
const { paginate } = require("../utils/pagination");
const { calculateTotals } = require("../utils/money");
const escapeRegex = require("../utils/escapeRegex");
const {
  ORDER_TYPES,
  PAYMENT_METHODS,
  ORDER_STATUSES,
  TERMINAL_STATUSES,
  PAYMENT_STATUSES,
  ORDER_DONE_STATUSES,
} = require("../constants/orderConstants");

// GET /api/orders/options  (fills the dropdowns, so the lists live in one place)
exports.getOrderOptions = (req, res) => {
  res.json({
    orderTypes: ORDER_TYPES,
    paymentMethods: PAYMENT_METHODS,
    statuses: ORDER_STATUSES,
    paymentStatuses: PAYMENT_STATUSES,
    taxRate: req.business.taxRate ?? 7.5,
  });
};

// POST /api/orders
exports.createOrder = async (req, res) => {
  try {
    const b = req.body;
    const businessId = req.business._id;

    // Both lookups include `business`, so ids belonging to another company are simply "not found"
    const customer = await Customer.findOne({
      _id: b.customer,
      business: businessId,
    });
    if (!customer)
      return res.status(400).json({ message: "Customer not found" });

    // No branch chosen (for example "All Branches" is selected): use the main one
    const branch = b.branch
      ? await Branch.findOne({
          _id: b.branch,
          business: businessId,
          status: "active",
        })
      : await Branch.findOne({ business: businessId, isDefault: true });
    if (!branch) return res.status(400).json({ message: "Branch not found" });

    // Amounts are always calculated here. Totals sent by the client are ignored.
    const taxRate = req.business.taxRate ?? 7.5;
    const totals = calculateTotals({
      items: b.items,
      discount: Number(b.discount) || 0,
      deliveryFee: Number(b.deliveryFee) || 0,
      taxRatePercent: taxRate,
    });
    if (totals.error) return res.status(400).json({ message: totals.error });

    // The number is taken last, so a rejected order never uses one up
    const orderNumber = await nextNumber(businessId, "order", "ORD");

    const order = await Order.create({
      business: businessId,
      branch: branch._id,
      customer: customer._id,
      customerName: customer.name,
      customerPhone: customer.phone,
      orderNumber,
      orderType: b.orderType || "Walk-in",
      paymentMethod: b.paymentMethod || "Cash",
      items: totals.lines,
      instructions: b.instructions || "",
      pickupDate: b.pickupDate,
      deliveryDate: b.deliveryDate,
      subtotal: totals.subtotal,
      discount: totals.discount,
      deliveryFee: totals.deliveryFee,
      taxRate,
      tax: totals.tax,
      total: totals.total,
      createdBy: req.user._id,
    });

    res.status(201).json({ message: "Order created", order });
  } catch (err) {
    if (err.name === "ValidationError")
      return res.status(400).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /api/orders?search=&status=&paymentStatus=&branch=&page=&limit=
exports.listOrders = async (req, res) => {
  try {
    const { search, status, paymentStatus, branch } = req.query;
    const filter = { business: req.business._id };

    if (branch) filter.branch = branch;
    if (status) filter.status = status;
    if (paymentStatus) filter.paymentStatus = paymentStatus;

    if (search) {
      const rx = new RegExp(
        escapeRegex(String(search).trim().slice(0, 100)),
        "i",
      );
      filter.$or = [{ orderNumber: rx }, { customerName: rx }];
    }

    const result = await paginate(Order, filter, req.query, {
      sort: { createdAt: -1 },
      populate: { path: "branch", select: "name" },
    });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /api/orders/:id
exports.getOrder = async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      business: req.business._id,
    })
      .populate("branch", "name")
      .populate("customer", "name phone")
      .populate("assignedStaff", "name");
    if (!order) return res.status(404).json({ message: "Order not found" });
    res.json({ order });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// PATCH /api/orders/:id/status  { status }
exports.updateOrderStatus = async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      business: req.business._id,
    });
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (TERMINAL_STATUSES.includes(order.status)) {
      return res
        .status(400)
        .json({
          message: `A ${order.status.toLowerCase()} order cannot be changed`,
        });
    }

    order.status = req.body.status;
    await order.save();
    res.json({ message: "Order updated", order });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// PATCH /api/orders/:id/assign  { staff: "<staff id>" }  or  { staff: null } to unassign
exports.assignOrderStaff = async (req, res) => {
  try {
    const businessId = req.business._id;
    const order = await Order.findOne({
      _id: req.params.id,
      business: businessId,
    });
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (TERMINAL_STATUSES.includes(order.status)) {
      return res
        .status(400)
        .json({
          message: `A ${order.status.toLowerCase()} order cannot be reassigned`,
        });
    }

    const staffId = req.body.staff;
    if (staffId === null) {
      order.assignedStaff = null;
    } else {
      // The staff member must belong to this business and be in a status that counts as working
      const staff = await Staff.findOne({
        _id: staffId,
        business: businessId,
      }).populate("status", "countsAsActive");
      if (!staff)
        return res.status(400).json({ message: "Staff member not found" });
      if (!staff.status || !staff.status.countsAsActive) {
        return res
          .status(400)
          .json({ message: "This staff member is not available for new work" });
      }
      order.assignedStaff = staff._id;
    }

    await order.save();
    res.json({
      message: staffId === null ? "Order unassigned" : "Order assigned",
      order,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// PATCH /api/orders/:id/rating  { score: 1-5, comment? }
exports.rateOrder = async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      business: req.business._id,
    });
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (!ORDER_DONE_STATUSES.includes(order.status)) {
      return res
        .status(400)
        .json({ message: "Only delivered or completed orders can be rated" });
    }

    order.rating = {
      score: req.body.score,
      comment: req.body.comment || "",
      ratedAt: new Date(),
    };
    await order.save();
    res.json({ message: "Rating saved", order });
  } catch (err) {
    if (err.name === "ValidationError")
      return res.status(400).json({ message: err.message });
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
