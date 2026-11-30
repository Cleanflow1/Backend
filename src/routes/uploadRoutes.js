const router = require("express").Router();
const { getUploadSignature } = require("../controllers/uploadController");
const { protect } = require("../middlewares/auth");

router.get("/signature", protect, getUploadSignature);

module.exports = router;
