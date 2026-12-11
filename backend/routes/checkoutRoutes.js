const crypto = require("crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

const Order = require("../models/Order");
const PaymentCard = require("../models/PaymentCard");
const Product = require("../models/Product");
const User = require("../models/User");
const authenticate = require("../middleware/authMiddleware");

const router = express.Router();
const TAX_RATE = 0.19;
const TAX_STAMP = 1;
const SHIPPING_FEE = 6.5;
const DEMO_COUPON = "ESHOP15";

router.use(authenticate);

function getCheckoutTotals(subtotal, deliveryMethod, couponCode) {
  const normalizedCoupon = couponCode.trim().toUpperCase();
  if (normalizedCoupon && normalizedCoupon !== DEMO_COUPON) {
    return { error: "This promo code is not valid." };
  }

  const discount =
    normalizedCoupon === DEMO_COUPON
      ? Math.round(subtotal * 0.15 * 100) / 100
      : 0;
  const taxableSubtotal = subtotal - discount;
  const tax = Math.round(taxableSubtotal * TAX_RATE * 100) / 100;
  const shipping = deliveryMethod === "ship" ? SHIPPING_FEE : 0;

  return {
    subtotal,
    shipping,
    tax,
    taxStamp: TAX_STAMP,
    discount,
    couponCode: normalizedCoupon,
    total: Math.round((taxableSubtotal + shipping + tax + TAX_STAMP) * 100) / 100,
  };
}

async function getUserCart(userId) {
  const user = await User.findById(userId).select("cart").lean().exec();
  if (!user) return { error: "Account not found.", status: 404 };
  if (!Array.isArray(user.cart) || user.cart.length === 0) {
    return { error: "Your cart is empty.", status: 400 };
  }

  const productIds = user.cart.map((item) => item.productId);
  const products = await Product.find({ id: { $in: productIds } })
    .select("-_id -createdAt -updatedAt")
    .lean()
    .exec();
  const productById = new Map(products.map((product) => [product.id, product]));
  const items = user.cart.map((item) => {
    const product = productById.get(item.productId);
    return product ? { ...product, quantity: item.quantity } : null;
  });

  if (items.some((item) => !item)) {
    return {
      error: "A product in your cart is no longer available. Update your cart and try again.",
      status: 409,
    };
  }

  const subtotal = items.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );
  return { user, items, subtotal };
}

function validateText(value, maxLength = 100) {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength
  );
}

function isValidAddress(address) {
  return (
    address &&
    validateText(address.state, 80) &&
    validateText(address.street, 200) &&
    typeof address.postalCode === "string" &&
    /^\d{4,6}$/.test(address.postalCode)
  );
}

function validateCheckoutDetails(body) {
  const personal = body.personalInfo;
  const invoice = body.invoiceAddress;
  const shipping = body.shippingAddress;

  if (
    !personal ||
    !["Mr", "Mrs"].includes(personal.salutation) ||
    !validateText(personal.firstName, 80) ||
    !validateText(personal.lastName, 80) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(personal.email || "") ||
    !/^\d{8}$/.test(personal.phone || "")
  ) {
    return "Complete your personal information with a valid email and 8-digit phone number.";
  }

  if (!["ship", "pickup"].includes(body.deliveryMethod)) {
    return "Select a valid delivery method.";
  }
  if (body.deliveryMethod === "ship" && !isValidAddress(shipping)) {
    return "Complete the shipping address and enter a 4 to 6 digit postal code.";
  }
  if (!isValidAddress(invoice)) {
    return "Complete the invoice address and enter a 4 to 6 digit postal code.";
  }
  if (
    !validateText(invoice.firstName, 80) ||
    !validateText(invoice.lastName, 80)
  ) {
    return "Complete the name on your invoice address.";
  }
  if (typeof body.cardNumber !== "string" || !/^\d{14}$/.test(body.cardNumber)) {
    return "Card number must be exactly 14 digits.";
  }
  if (
    typeof body.checkoutRequestId !== "string" ||
    !/^[\da-f-]{20,50}$/i.test(body.checkoutRequestId)
  ) {
    return "Checkout session is invalid. Refresh checkout and try again.";
  }

  return "";
}

function toOrderResponse(order) {
  return {
    id: order._id,
    orderNumber: order.orderNumber,
    status: order.status,
    customer: order.customer,
    deliveryMethod: order.deliveryMethod,
    shippingAddress: order.shippingAddress,
    invoiceAddress: order.invoiceAddress,
    payment: order.payment,
    items: order.items,
    subtotal: order.subtotal,
    shipping: order.shipping,
    tax: order.tax,
    taxStamp: order.taxStamp,
    discount: order.discount,
    couponCode: order.couponCode,
    total: order.total,
    createdAt: order.createdAt,
  };
}

router.post("/checkout/quote", async (req, res) => {
  const deliveryMethod = req.body?.deliveryMethod;
  if (!["ship", "pickup"].includes(deliveryMethod)) {
    return res.status(400).json({ message: "Select a valid delivery method." });
  }

  try {
    const cart = await getUserCart(req.userId);
    if (cart.error) return res.status(cart.status).json({ message: cart.error });

    const totals = getCheckoutTotals(
      cart.subtotal,
      deliveryMethod,
      typeof req.body?.couponCode === "string" ? req.body.couponCode : ""
    );
    if (totals.error) return res.status(400).json({ message: totals.error });

    return res.json({ ...totals, items: cart.items });
  } catch (error) {
    console.error("Checkout quote failed:", error);
    return res.status(500).json({ message: "Checkout totals could not be calculated." });
  }
});

router.post("/checkout", async (req, res) => {
  const validationError = validateCheckoutDetails(req.body || {});
  if (validationError) return res.status(400).json({ message: validationError });

  try {
    const existingOrder = await Order.findOne({
      userId: req.userId,
      checkoutRequestId: req.body.checkoutRequestId,
    })
      .lean()
      .exec();
    if (existingOrder) {
      return res.json({ order: toOrderResponse(existingOrder) });
    }

    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "Account not found." });
    if (!Array.isArray(user.cart) || user.cart.length === 0) {
      return res.status(400).json({ message: "Your cart is empty." });
    }

    const paymentCard = await PaymentCard.findOne({
      userId: req.userId,
      active: true,
    })
      .select("cardNumberHash lastFour")
      .lean()
      .exec();
    if (!paymentCard) {
      return res.status(503).json({
        message: "Card verification is not configured for this account.",
      });
    }
    const cardMatches = await bcrypt.compare(
      req.body.cardNumber,
      paymentCard.cardNumberHash
    );
    if (!cardMatches) {
      return res.status(402).json({ message: "This card could not be verified." });
    }

    const cart = await getUserCart(req.userId);
    if (cart.error) return res.status(cart.status).json({ message: cart.error });

    const couponCode =
      typeof req.body.couponCode === "string" ? req.body.couponCode : "";
    const totals = getCheckoutTotals(
      cart.subtotal,
      req.body.deliveryMethod,
      couponCode
    );
    if (totals.error) return res.status(400).json({ message: totals.error });

    const personal = req.body.personalInfo;
    const invoiceAddress = req.body.invoiceAddress;
    const orderDocument = new Order({
      userId: req.userId,
      orderNumber: `ESH-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
      checkoutRequestId: req.body.checkoutRequestId,
      customer: {
        ...personal,
        countryCode: "+216",
        firstName: personal.firstName.trim(),
        lastName: personal.lastName.trim(),
        email: personal.email.trim(),
      },
      deliveryMethod: req.body.deliveryMethod,
      shippingAddress:
        req.body.deliveryMethod === "ship"
          ? {
              ...req.body.shippingAddress,
              firstName: personal.firstName.trim(),
              lastName: personal.lastName.trim(),
            }
          : null,
      invoiceAddress: {
        ...invoiceAddress,
        firstName: invoiceAddress.firstName.trim(),
        lastName: invoiceAddress.lastName.trim(),
        state: invoiceAddress.state.trim(),
        street: invoiceAddress.street.trim(),
        postalCode: invoiceAddress.postalCode.trim(),
      },
      payment: {
        method: "credit-card",
        cardLastFour: paymentCard.lastFour,
      },
      items: cart.items.map((item) => ({
        productId: item.id,
        title: item.title,
        brand: item.brand,
        image: item.image,
        price: item.price,
        quantity: item.quantity,
      })),
      ...totals,
    });

    await orderDocument.save();
    try {
      user.cart = [];
      await user.save();
    } catch (error) {
      await Order.deleteOne({ _id: orderDocument._id, userId: req.userId });
      throw error;
    }

    return res.status(201).json({ order: toOrderResponse(orderDocument) });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      return res.status(400).json({ message: "Checkout information is invalid." });
    }
    console.error("Checkout failed:", error);
    return res.status(500).json({ message: "Your order could not be completed." });
  }
});

router.get("/orders", async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    return res.json({ items: orders.map(toOrderResponse) });
  } catch (error) {
    console.error("Order history lookup failed:", error);
    return res.status(500).json({ message: "Your orders could not be loaded." });
  }
});

module.exports = router;
