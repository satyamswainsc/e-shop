const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const router = express.Router();

router.post("/check-phone", async (req, res) => {
  try {
    const { countryCode, phone } = req.body;

    if (countryCode !== "+216" || !/^\d{8}$/.test(phone || "")) {
      return res.status(400).json({
        message: "Invalid phone number",
      });
    }

    const user = await User.findOne({ countryCode, phone });

    return res.json({ exists: Boolean(user) });
  } catch (error) {
    return res.status(500).json({
      message: "Server error",
    });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { countryCode, phone, method, otp, password } = req.body;

    if (countryCode !== "+216" || !/^\d{8}$/.test(phone || "")) {
      return res.status(400).json({
        message: "Invalid credentials",
      });
    }

    if (!["otp", "password"].includes(method)) {
      return res.status(400).json({
        message: "Invalid login method",
      });
    }

    const user = await User.findOne({ countryCode, phone });

    if (!user) {
      return res.status(401).json({
        message: "Invalid credentials",
      });
    }

    let valid = false;

    if (method === "otp" && /^\d{6}$/.test(otp || "") && user.otp) {
      valid = await bcrypt.compare(otp, user.otp);
    }

    if (method === "password" && typeof password === "string" && user.password) {
      valid = await bcrypt.compare(password, user.password);
    }

    if (!valid) {
      return res.status(401).json({
        message: "Invalid credentials",
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured");
    }

    const token = jwt.sign(
      { id: user._id.toString(), role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.json({
      token,
      user: {
        id: user._id,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Server error",
    });
  }
});

module.exports = router;