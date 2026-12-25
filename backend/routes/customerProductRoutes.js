const express = require("express");
const customerProductController = require("../controllers/customerProductController");
const authenticate = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.get("/wishlist", customerProductController.getWishlist);
router.post("/wishlist/:productId", customerProductController.addWishlistItem);
router.delete(
  "/wishlist/:productId",
  customerProductController.removeWishlistItem
);
router.get("/cart", customerProductController.getCart);
router.post("/cart/:productId", customerProductController.addCartItem);
router.patch(
  "/cart/:productId",
  customerProductController.updateCartItemQuantity
);
router.delete("/cart/:productId", customerProductController.removeCartItem);

module.exports = router;
