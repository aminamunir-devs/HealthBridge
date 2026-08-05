import jwt from "jsonwebtoken";

export const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      token = req.headers.authorization.split(" ")[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET || "fallback_secret");

      // Normalize user object so both req.user._id and req.user.id work seamlessly
      req.user = {
        ...decoded,
        _id: decoded._id || decoded.id,
      };

      return next();
    } catch (error) {
      return res.status(401).json({ message: "Not authorized, token failed" });
    }
  }

  if (!token) {
    return res.status(401).json({ message: "Not authorized, no token" });
  }
};

export const admin = (req, res, next) => {
  // Case-insensitive check for Admin
  if (req.user && String(req.user.role).toLowerCase() === "admin") {
    return next();
  } else {
    return res.status(403).json({ message: "Not authorized as an admin" });
  }
};

export const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    const userRole = req.user?.role ? String(req.user.role).toLowerCase() : "";
    const allowedRoles = roles.map((r) => String(r).toLowerCase());

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        message: `User role '${req.user?.role}' is not authorized to access this route`,
      });
    }
    next();
  };
};