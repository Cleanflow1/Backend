const mongoose = require('mongoose');
const Order = require('../models/Order');
const { toNaira } = require('./money');
const { ORDER_ACTIVE_STATUSES, ORDER_DONE_STATUSES } = require('../constants/orderConstants');

// Stats are worked out from the orders themselves every time, never stored on the staff record.
// Stored counters drift (reassigning an order, cancelling one, undoing a payment) and then show wrong numbers.
//
// When cleaning jobs exist, add a second aggregation over them here and add the two results together. Nothing
// else needs to change, because every screen reads these two functions.
//
// NOTE: aggregate() does not convert ids for you the way find() does, so every id passed to $match must
// already be an ObjectId, never a string.

const emptyStats = () => ({ activeJobs: 0, completedJobs: 0, rating: null, ratingCount: 0, revenue: 0 });

const roundOne = (n) => Math.round(n * 10) / 10;

const groupByStaff = () => ({
  $group: {
    _id: '$assignedStaff',
    activeJobs: { $sum: { $cond: [{ $in: ['$status', ORDER_ACTIVE_STATUSES] }, 1, 0] } },
    completedJobs: { $sum: { $cond: [{ $in: ['$status', ORDER_DONE_STATUSES] }, 1, 0] } },
    // Revenue is money actually received: only orders that are fully paid
    revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$total', 0] } },
    ratingSum: { $sum: { $ifNull: ['$rating.score', 0] } },
    ratingCount: { $sum: { $cond: [{ $gt: [{ $ifNull: ['$rating.score', 0] }, 0] }, 1, 0] } },
  },
});

const toStats = (row) => ({
  activeJobs: row.activeJobs,
  completedJobs: row.completedJobs,
  rating: row.ratingCount > 0 ? roundOne(row.ratingSum / row.ratingCount) : null,
  ratingCount: row.ratingCount,
  revenue: toNaira(row.revenue),
});

// Stats for a list of staff, as a Map of staffId -> stats. Staff with no orders get zeros.
const getStaffStats = async (businessId, staffIds) => {
  const stats = new Map(staffIds.map((id) => [String(id), emptyStats()]));
  if (staffIds.length === 0) return stats;

  const rows = await Order.aggregate([
    { $match: { business: businessId, assignedStaff: { $in: staffIds }, status: { $ne: 'Cancelled' } } },
    groupByStaff(),
  ]);
  for (const row of rows) stats.set(String(row._id), toStats(row));
  return stats;
};

// Totals for the cards at the top of the Staff page, optionally for one branch (the branch the order was taken at)
const getStaffSummary = async (businessId, branchId) => {
  const match = { business: businessId, assignedStaff: { $ne: null }, status: { $ne: 'Cancelled' } };
  if (branchId) match.branch = new mongoose.Types.ObjectId(String(branchId));

  const rows = await Order.aggregate([{ $match: match }, groupByStaff()]);

  let activeJobs = 0;
  let completedJobs = 0;
  let revenueKobo = 0;
  let ratingSum = 0;
  let ratingCount = 0;
  for (const r of rows) {
    activeJobs += r.activeJobs;
    completedJobs += r.completedJobs;
    revenueKobo += r.revenue;
    ratingSum += r.ratingSum;
    ratingCount += r.ratingCount;
  }

  // Top performer: most revenue, then most completed jobs. Nobody with no results yet.
  const ranked = rows
    .filter((r) => r.revenue > 0 || r.completedJobs > 0)
    .sort((a, b) => b.revenue - a.revenue || b.completedJobs - a.completedJobs);
  const best = ranked[0];

  return {
    activeJobs,
    completedJobs,
    revenue: toNaira(revenueKobo),
    avgRating: ratingCount > 0 ? roundOne(ratingSum / ratingCount) : null,
    top: best ? { staffId: best._id, revenue: toNaira(best.revenue), completedJobs: best.completedJobs } : null,
  };
};

module.exports = { emptyStats, getStaffStats, getStaffSummary };