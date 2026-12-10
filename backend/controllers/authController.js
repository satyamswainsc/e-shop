const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const validPhone = (phone, countryCode) =>
  typeof phone === "string" &&
  /^\d{8}$/.test(phone) &&
  countryCode === "+216";

exports.checkPhone = async (req, res) => {
  try {
    const { phone, countryCode } = req.body;

    if (!validPhone(phone, countryCode)) {
      return res.status(400).json({
        code: "INVALID_PHONE",
      });
    }

    const user = await User.findOne({
      phone,
      countryCode,
    });

    if (!user) {
      return res.status(404).json({
        code: "PHONE_NOT_FOUND",
      });
    }

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ code: "SERVER_ERROR" });
  }
};

exports.loginWithPassword = async (req, res) => {
  try {
    const { phone, countryCode, password } = req.body;

    if (
      !validPhone(phone, countryCode) ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        code: "INVALID_INPUT",
      });
    }

    const user = await User.findOne({
      phone,
      countryCode,
    }).select("+passwordHash");

    if (
      !user ||
      !(await bcrypt.compare(password, user.passwordHash))
    ) {
      return res.status(401).json({
        code: "INVALID_CREDENTIALS",
      });
    }

    const token = jwt.sign(
      { userId: user._id.toString() },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    res.json({ token });
  } catch (error) {
    res.status(500).json({ code: "SERVER_ERROR" });
  }
};

exports.loginWithOtp = async (req, res) => {
  try {
    const { phone, countryCode, otp } = req.body;

    if (
      !validPhone(phone, countryCode) ||
      typeof otp !== "string" ||
      !/^\d{6}$/.test(otp)
    ) {
      return res.status(400).json({
        code: "INVALID_INPUT",
      });
    }

    const user = await User.findOne({
      phone,
      countryCode,
    }).select("+otpHash");

    if (
      !user ||
      !(await bcrypt.compare(otp, user.otpHash))
    ) {
      return res.status(401).json({
        code: "INVALID_CREDENTIALS",
      });
    }

    const token = jwt.sign(
      { userId: user._id.toString() },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    res.json({ token });
  } catch (error) {
    res.status(500).json({ code: "SERVER_ERROR" });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select(
      "phone countryCode role"
    );

    if (!user) {
      return res.status(401).json({
        code: "UNAUTHORIZED",
      });
    }

    res.json({ user });
  } catch (error) {
    res.status(500).json({ code: "SERVER_ERROR" });
  }
};