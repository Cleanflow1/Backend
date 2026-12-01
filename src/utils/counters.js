const Counter = require("../models/Counter");

// Produces the next human-friendly number for a business, e.g. nextNumber(id, 'order', 'ORD') -> "ORD-0001".
// The increment happens inside MongoDB in one step, so two orders created at the same moment never get the same number.
exports.nextNumber = async (businessId, key, prefix, width = 4) => {
  const bump = () =>
    Counter.findOneAndUpdate(
      { business: businessId, key },
      { $inc: { seq: 1 } },
      { new: true, upsert: true },
    );

  let counter;
  try {
    counter = await bump();
  } catch (err) {
    // The very first call for a series can collide with another first call. The row exists now, so retry once.
    if (err.code !== 11000) throw err;
    counter = await bump();
  }

  return `${prefix}-${String(counter.seq).padStart(width, "0")}`;
};
