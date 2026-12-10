const jwt = require("jsonwebtoken");

function authenticate(req, res, next) {
  const header = req.headers.authorization || "";

  const token = header.startsWith("Bearer ")
    ? header.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({
      code: "UNAUTHORIZED",
    });
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const userId = decoded.userId || decoded.id;
    if (!userId) {
      return res.status(401).json({
        code: "UNAUTHORIZED",
      });
    }

    req.userId = userId;
    next();
  } catch {
    res.status(401).json({
      code: "UNAUTHORIZED",
    });
  }
}

module.exports = authenticate;