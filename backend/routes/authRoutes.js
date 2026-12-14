const express = require("express");
const authController = require("../controllers/authController");

const router = express.Router();

router.post("/check-phone", authController.checkPhone);
router.post("/login", authController.login);

module.exports = router;