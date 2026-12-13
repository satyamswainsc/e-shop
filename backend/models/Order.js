const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    title: { type: String, required: true },
    brand: { type: String, required: true },
    image: { type: String, required: true },
    specifications: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 5 },
  },
  { _id: false }
);

const addressSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    state: { type: String, required: true },
    street: { type: String, required: true },
    postalCode: { type: String, required: true },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    orderNumber: { type: String, required: true, unique: true },
    checkoutRequestId: { type: String, required: true },
    status: {
      type: String,
      enum: ["In process", "Pending", "Delivered"],
      default: "In process",
    },
    customer: {
      salutation: { type: String, enum: ["Mr", "Mrs"], required: true },
      firstName: { type: String, required: true },
      lastName: { type: String, required: true },
      email: { type: String, required: true },
      countryCode: { type: String, required: true },
      phone: { type: String, required: true },
    },
    deliveryMethod: {
      type: String,
      enum: ["ship", "pickup"],
      required: true,
    },
    shippingAddress: { type: addressSchema, default: null },
    invoiceAddress: { type: addressSchema, required: true },
    payment: {
      method: { type: String, enum: ["credit-card"], required: true },
      cardLastFour: { type: String, required: true },
    },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    shipping: { type: Number, required: true, min: 0 },
    tax: { type: Number, required: true, min: 0 },
    taxStamp: { type: Number, required: true, min: 0 },
    discount: { type: Number, required: true, min: 0 },
    couponCode: { type: String, default: "" },
    total: { type: Number, required: true, min: 0 },
  },
  { timestamps: true, versionKey: false }
);

orderSchema.index({ userId: 1, checkoutRequestId: 1 }, { unique: true });
orderSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Order", orderSchema);
