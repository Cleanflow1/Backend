// Reads ?page=2&limit=20 safely: always a whole number, never below 1, never above maxLimit
const getPagination = (query, { defaultLimit = 20, maxLimit = 100 } = {}) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(
    Math.max(parseInt(query.limit, 10) || defaultLimit, 1),
    maxLimit,
  );
  return { page, limit, skip: (page - 1) * limit };
};

// Runs a paginated query and returns { items, page, limit, total }, the same shape for every list endpoint
const paginate = async (
  Model,
  filter,
  query,
  { sort = { createdAt: -1 }, populate } = {},
) => {
  const { page, limit, skip } = getPagination(query);

  let find = Model.find(filter).sort(sort).skip(skip).limit(limit);
  if (populate) find = find.populate(populate);

  const [items, total] = await Promise.all([
    find,
    Model.countDocuments(filter),
  ]);
  return { items, page, limit, total };
};

module.exports = { getPagination, paginate };
