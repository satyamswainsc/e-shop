const express = require("express");
const Product = require("../models/Product");
const User = require("../models/User");
const authenticate = require("../middleware/authMiddleware");

const router = express.Router();
const CART_QUANTITY_LIMIT = 5;
const TAX_RATE = 0.19;

router.use(authenticate);

async function getCartSummary(cart) {
  const productIds = cart.map((item) => item.productId);
  const products = await Product.find({ id: { $in: productIds } })
    .select("-_id -createdAt -updatedAt")
    .lean()
    .exec();
  const productById = new Map(products.map((product) => [product.id, product]));
  const items = cart
    .map((item) => {
      const product = productById.get(item.productId);
      return product ? { ...product, quantity: item.quantity } : null;
    })
    .filter(Boolean);
  const subtotal = items.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );
  const tax = Math.round(subtotal * TAX_RATE * 100) / 100;

  return {
    items,
    subtotal,
    tax,
    total: subtotal + tax,
  };
}

router.get("/wishlist", async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("wishlist").lean().exec();
    if (!user) return res.status(404).json({ message: "Account not found." });

    const wishlistIds = user.wishlist || [];
    const products = await Product.find({ id: { $in: wishlistIds } })
      .select("-_id -createdAt -updatedAt")
      .lean()
      .exec();
    const productById = new Map(products.map((product) => [product.id, product]));

    return res.json({
      items: wishlistIds.map((id) => productById.get(id)).filter(Boolean),
    });
  } catch (error) {
    console.error("Wishlist lookup failed:", error);
    return res.status(500).json({ message: "Wishlist could not be loaded." });
  }
});

router.post("/wishlist/:productId", async (req, res) => {
  try {
    const { productId } = req.params;
    const productExists = await Product.exists({ id: productId });
    if (!productExists) {
      return res.status(404).json({ message: "Product not found." });
    }

    const alreadySaved = await User.exists({
      _id: req.userId,
      wishlist: productId,
    });
    const user = await User.findByIdAndUpdate(
      req.userId,
      { $addToSet: { wishlist: productId } },
      { new: true, projection: { wishlist: 1 } }
    );
    if (!user) return res.status(404).json({ message: "Account not found." });

    return res.status(alreadySaved ? 200 : 201).json({
      message: alreadySaved
        ? "Product is already in your wishlist."
        : "Product added to your wishlist.",
      alreadySaved: Boolean(alreadySaved),
    });
  } catch (error) {
    console.error("Wishlist update failed:", error);
    return res.status(500).json({ message: "Wishlist could not be updated." });
  }
});

router.delete("/wishlist/:productId", async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.userId,
      { $pull: { wishlist: req.params.productId } },
      { new: true, projection: { wishlist: 1 } }
    );
    if (!user) return res.status(404).json({ message: "Account not found." });

    return res.json({ message: "Product removed from your wishlist." });
  } catch (error) {
    console.error("Wishlist removal failed:", error);
    return res.status(500).json({ message: "Wishlist could not be updated." });
  }
});

router.get("/cart", async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("cart").lean().exec();
    if (!user) return res.status(404).json({ message: "Account not found." });
    return res.json(await getCartSummary(user.cart || []));
  } catch (error) {
    console.error("Cart lookup failed:", error);
    return res.status(500).json({ message: "Cart could not be loaded." });
  }
});

router.post("/cart/:productId", async (req, res) => {
  try {
    const { productId } = req.params;
    const quantity = req.body?.quantity ?? 1;
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > CART_QUANTITY_LIMIT
    ) {
      return res.status(400).json({
        message: `Quantity must be between 1 and ${CART_QUANTITY_LIMIT}.`,
      });
    }

    const productExists = await Product.exists({ id: productId });
    if (!productExists) {
      return res.status(404).json({ message: "Product not found." });
    }

    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "Account not found." });

    const cartItem = user.cart.find((item) => item.productId === productId);
    if (cartItem && cartItem.quantity + quantity > CART_QUANTITY_LIMIT) {
      return res.status(400).json({
        message: `You can add up to ${CART_QUANTITY_LIMIT} of this product.`,
      });
    }

    if (cartItem) cartItem.quantity += quantity;
    else user.cart.push({ productId, quantity });
    await user.save();

    return res.json({
      message: "Item successfully added to cart.",
      ...(await getCartSummary(user.cart)),
    });
  } catch (error) {
    console.error("Cart update failed:", error);
    return res.status(500).json({ message: "Cart could not be updated." });
  }
});

router.patch("/cart/:productId", async (req, res) => {
  try {
    const { quantity } = req.body || {};
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > CART_QUANTITY_LIMIT
    ) {
      return res.status(400).json({
        message: `Quantity must be between 1 and ${CART_QUANTITY_LIMIT}.`,
      });
    }

    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "Account not found." });

    const cartItem = user.cart.find(
      (item) => item.productId === req.params.productId
    );
    if (!cartItem) {
      return res.status(404).json({ message: "Product is not in your cart." });
    }

    cartItem.quantity = quantity;
    await user.save();
    return res.json(await getCartSummary(user.cart));
  } catch (error) {
    console.error("Cart quantity update failed:", error);
    return res.status(500).json({ message: "Cart could not be updated." });
  }
});

router.delete("/cart/:productId", async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "Account not found." });

    user.cart = user.cart.filter(
      (item) => item.productId !== req.params.productId
    );
    await user.save();
    return res.json(await getCartSummary(user.cart));
  } catch (error) {
    console.error("Cart removal failed:", error);
    return res.status(500).json({ message: "Cart could not be updated." });
  }
});

module.exports = router;
