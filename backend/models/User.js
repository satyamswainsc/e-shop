const mongoose = require("mongoose");

const cartItemSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      default: 1,
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema({
  countryCode: {
    type: String,
    required: true,
    default: "+216",
  },

  phone: {
    type: String,
    required: true,
    unique: true,
  },

  otpHash: {
    type: String,
    select: false,
  },

  passwordHash: {
    type: String,
    select: false,
  },

  role: {
    type: String,
    default: "customer",
  },

  wishlist: {
    type: [String],
    default: [],
  },

  cart: {
    type: [cartItemSchema],
    default: [],
  },
});

module.exports = mongoose.model("User", userSchema);