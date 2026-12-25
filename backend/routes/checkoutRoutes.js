const express = require("express");
const checkoutController = require("../controllers/checkoutController");
const authenticate = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.post("/checkout/quote", checkoutController.getCheckoutQuote);
router.post("/checkout", checkoutController.createCheckout);
router.get("/orders", checkoutController.getOrders);

module.exports = router;
