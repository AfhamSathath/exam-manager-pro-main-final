import jwt from "jsonwebtoken";
import User from "../models/userModel.js";

/**
 * Protect routes with JWT authentication
 */
export const protect = async (req, res, next) => {
  let token;

  console.log('Protect middleware hit');
  console.log('Headers:', req.headers.authorization ? 'Authorization header present' : 'Authorization header MISSING');

  // Check if Authorization header exists and starts with "Bearer"
  if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
    token = req.headers.authorization.split(" ")[1];

    if (!token) {
      console.log('Token missing after split');
      return res.status(401).json({ message: "Not authorized, token missing" });
    }

    try {
      // Verify JWT
      console.log('Verifying token with secret...');
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      console.log('Token decoded successfully, id:', decoded.id);

      // Attach user to request (excluding password)
      req.user = await User.findById(decoded.id).select("-password");

      if (!req.user) {
        console.log('User not found in database for id:', decoded.id);
        return res.status(401).json({ message: "Not authorized, user not found" });
      }

      console.log('User found:', req.user.email, 'Roles:', req.user.roles);
      next();
    } catch (err) {
      console.error("JWT verification error:", err.message);
      return res.status(401).json({ message: "Not authorized, token invalid" });
    }
  } else {
    console.log('No valid Authorization header');
    return res.status(401).json({ message: "Not authorized, token missing" });
  }
};

/**
 * Role-based access control
 * Example usage: authorize("lecturer", "examiner")
 */
export const authorize = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: "Not authorized" });
  }

  if (!req.user.roles || !req.user.roles.some(role => roles.includes(role))) {
    return res.status(403).json({ message: "Forbidden: insufficient permissions" });
  }

  next();
};
