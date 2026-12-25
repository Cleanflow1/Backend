const { body, param, query } = require("express-validator");

const periods = ["7d", "30d", "90d"];

exports.overviewRules = [
  query("period")
    .optional()
    .isIn(periods)
    .withMessage(`Period must be one of: ${periods.join(", ")}`),
];

exports.askRules = [
  body("question")
    .isString()
    .withMessage("Question is required")
    .trim()
    .isLength({ min: 3, max: 1000 })
    .withMessage("Question must be between 3 and 1000 characters"),
  body("period")
    .optional()
    .isIn(periods)
    .withMessage(`Period must be one of: ${periods.join(", ")}`),
  body("conversationId")
    .optional()
    .isMongoId()
    .withMessage("Invalid conversation id"),
];

exports.conversationListRules = [
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be positive"),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage("Limit must be between 1 and 50"),
];

exports.conversationIdRules = [
  param("id").isMongoId().withMessage("Invalid conversation id"),
  ...exports.conversationListRules,
];
