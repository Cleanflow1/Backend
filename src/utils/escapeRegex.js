// Makes user text safe to put inside a regular expression, so searching for "a.b(" can't break or abuse the query
module.exports = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
