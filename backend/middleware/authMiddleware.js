import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const protect = async (req, res, next) => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer')) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized, no token',
    });
  }

  try {
    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Load the account rather than trusting the token's contents.
    //
    // A JWT is a snapshot from the moment it was signed. If the account has
    // since been deleted, or its role changed, the token still says otherwise
    // — and ours last for days. One query per request buys us revocation.
    const user = await User.findById(decoded._id || decoded.id).select(
      'name email role'
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized, account no longer exists',
      });
    }

    // Downstream controllers read _id, role, name and email from this.
    req.user = {
      _id: user._id,
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized, token failed',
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