import jwt from 'jsonwebtoken';

export const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = {
        ...decoded,
        _id: decoded._id || decoded.id,
      };
      return next();
    } catch (error) {
      return res.status(401).json({ 
        success: false, 
        message: 'Not authorized, token failed' 
      });
    }
  }

  if (!token) {
    return res.status(401).json({ 
      success: false, 
      message: 'Not authorized, no token' 
    });
  }
};

export const admin = (req, res, next) => {
  const userRole = String(req.user?.role || '').toLowerCase();
  if (userRole === 'admin') {
    return next();
  } else {
    return res.status(403).json({ 
      success: false, 
      message: 'Not authorized as an admin' 
    });
  }
};

/**
 * Role-based authorization middleware
 * Usage: restrictTo("admin", "doctor", "billing")
 */
export const restrictTo = (...roles) => {
  return (req, res, next) => {
    const userRole = req.user?.role ? String(req.user.role).toLowerCase() : "";
    const allowedRoles = roles.map((r) => String(r).toLowerCase());

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: `User role '${req.user?.role}' not authorized. Required: ${roles.join(", ")}`
      });
    }
    next();
  };
};

export const authorizeRoles = restrictTo;