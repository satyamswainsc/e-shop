const mongoose = require("mongoose");

const paymentCardSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    cardNumberHash: {
      type: String,
      required: true,
    },
    lastFour: {
      type: String,
      required: true,
      match: /^\d{4}$/,
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("PaymentCard", paymentCardSchema);
