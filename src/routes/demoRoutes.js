const router = require("express").Router();
const { createDemoRequest } = require("../controllers/demoController");
const { demoRequestRules } = require("../middlewares/demoValidation");
const { handleValidation } = require("../middlewares/validate");

router.post("/", demoRequestRules, handleValidation, createDemoRequest);

module.exports = router;
