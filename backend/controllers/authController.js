const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const isValidPhone = (phone, countryCode) =>
  typeof phone === "string" &&
  /^\d{8}$/.test(phone) &&
  countryCode === "+216";

exports.checkPhone = async (req, res) => {
  const { phone, countryCode } = req.body || {};
  if (!isValidPhone(phone, countryCode)) {
    return res.status(400).json({ message: "Invalid phone number." });
  }

  try {
    const user = await User.exists({ countryCode, phone });
    return res.json({ exists: Boolean(user) });
  } catch (error) {
    console.error("Phone validation failed:", error);
    return res.status(500).json({ message: "Phone number could not be checked." });
  }
};

exports.login = async (req, res) => {
  const { countryCode, phone, method, otp, password } = req.body || {};
  if (!isValidPhone(phone, countryCode)) {
    return res.status(400).json({ message: "Invalid phone number." });
  }

  if (!["otp", "password"].includes(method)) {
    return res.status(400).json({ message: "Select a valid login method." });
  }

  const credential = method === "otp" ? otp : password;
  if (
    typeof credential !== "string" ||
    (method === "otp" ? !/^\d{6}$/.test(credential) : credential.length === 0)
  ) {
    return res.status(400).json({
      message: method === "otp" ? "Enter a valid 6-digit code." : "Enter your password.",
    });
  }

  try {
    const user = await User.findOne({ countryCode, phone }).select(
      "+passwordHash +otpHash"
    );
    const credentialHash =
      method === "otp" ? user?.otpHash : user?.passwordHash;

    if (!user || !credentialHash || !(await bcrypt.compare(credential, credentialHash))) {
      return res.status(401).json({ message: "Invalid phone number or credentials." });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured.");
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
    console.error("Login failed:", error);
    return res.status(500).json({ message: "Login could not be completed." });
  }
};
