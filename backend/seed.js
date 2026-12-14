require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

const users = [
  {
    phone: "20405369",
    password: "Password@123",
    otp: "123456",
  },
  {
    phone: "98765432",
    password: "Test@123",
    otp: "654321",
  },
];

async function seedUsers() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    for (const user of users) {
      const passwordHash = await bcrypt.hash(
        user.password,
        12
      );

      const otpHash = await bcrypt.hash(user.otp, 12);

      await User.updateOne(
        { phone: user.phone },
        {
          $set: {
            phone: user.phone,
            countryCode: "+216",
            passwordHash,
            otpHash,
            role: "customer",
          },
        },
        { upsert: true }
      );
    }

    console.log("Demo users created successfully!");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedUsers();