require("dotenv").config();

const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const PaymentCard = require("./models/PaymentCard");
const User = require("./models/User");

async function seedPaymentCards() {
  const cardNumber = process.env.DEMO_CARD_NUMBER || "";
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is not configured.");
  }
  if (!/^\d{14}$/.test(cardNumber)) {
    throw new Error("DEMO_CARD_NUMBER must be exactly 14 digits.");
  }

  await mongoose.connect(process.env.MONGO_URI);
  const users = await User.find({ role: "customer" }).select("_id").lean().exec();
  if (users.length === 0) {
    throw new Error("No customer accounts exist to configure for checkout.");
  }

  const cardNumberHash = await bcrypt.hash(cardNumber, 12);
  const operations = users.map((user) => ({
    updateOne: {
      filter: { userId: user._id },
      update: {
        $set: {
          userId: user._id,
          cardNumberHash,
          lastFour: cardNumber.slice(-4),
          active: true,
        },
      },
      upsert: true,
    },
  }));
  await PaymentCard.bulkWrite(operations, { ordered: true });
  console.log(`Configured demo card verification for ${users.length} customer account(s).`);
}

seedPaymentCards()
  .catch((error) => {
    console.error("Demo card setup failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
