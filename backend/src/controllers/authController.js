// backend/controllers/authController.js
import User from "../models/userModel.js";
import jwt from "jsonwebtoken";
import { sendOTP } from "../utils/emailService.js";

// ===== Generate JWT Token =====
const genToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });

// ===== Register User =====
export const register = async (req, res) => {
  try {
    const { name, email, password, department, role, year, semester, courses } = req.body;

    // Check required fields
    if (!name || !email || !password || !department || !role) {
      return res.status(400).json({ message: "Please fill all required fields" });
    }

    // Examiner extra validation
    if (role === "examiner") {
      if (!year || !semester || !courses || !Array.isArray(courses) || courses.length === 0) {
        return res.status(400).json({ message: "Examiner must select year, semester, and at least one course" });
      }
    }

    // Check if user already exists
    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ message: "User already exists" });

    // Generate OTP
    const otpResult = await sendOTP(email);
    if (!otpResult.success) {
      return res.status(500).json({ message: "Error sending verification email. Please try again later." });
    }

    // Build user payload
    const userPayload = {
      name,
      email,
      password,
      department,
      role,
      otp: otpResult.otp,
      otpExpires: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes
      isVerified: false,
    };

    if (role === "examiner") {
      userPayload.year = year;
      userPayload.semester = semester;
      userPayload.courses = courses;
    }

    // Create new user
    const user = await User.create(userPayload);

    // Return message indicating OTP sent
    res.status(201).json({
      message: "Registration successful. Please check your email for the OTP.",
      email: user.email,
    });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// ===== Verify OTP =====
export const verifyOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ message: "Email and OTP are required" });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Check if OTP matches and is not expired
    if (user.otp === otp && user.otpExpires > Date.now()) {
      user.isVerified = true;
      user.otp = undefined;
      user.otpExpires = undefined;
      await user.save();

      return res.json({
        message: "OTP verified successfully.",
        token: genToken(user._id),
        user: {
          _id: user._id,
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department,
          year: user.year,
          semester: user.semester,
          courses: user.courses,
        },
      });
    } else {
      return res.status(400).json({ message: "Invalid or expired OTP" });
    }
  } catch (err) {
    console.error("Verify OTP error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// ===== Resend OTP =====
export const resendOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Generate new OTP
    const otpResult = await sendOTP(email);
    if (!otpResult.success) {
      return res.status(500).json({ message: "Error sending OTP. Please try again later." });
    }

    user.otp = otpResult.otp;
    user.otpExpires = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
    await user.save();

    res.json({ message: "OTP resent successfully. Please check your email." });
  } catch (err) {
    console.error("Resend OTP error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// ===== Login User =====
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user by email
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: "Invalid credentials" });

    // Check password
    const isMatch = await user.matchPassword(password);
    if (!isMatch) return res.status(400).json({ message: "Invalid credentials" });

    // Generate and send OTP for login verification (2FA)
    const otpResult = await sendOTP(email);
    if (!otpResult.success) {
      return res.status(500).json({ message: "Error sending verification email. Please try again later." });
    }

    // Save OTP to user
    user.otp = otpResult.otp;
    user.otpExpires = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
    await user.save();

    // Return message indicating OTP sent - forces user to verify-otp page
    res.json({
      message: "Credentials valid. Please check your email for the login OTP.",
      needsVerification: true,
      email: user.email,
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// ===== Get Current User =====
export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });

    res.json({ user });
  } catch (err) {
    console.error("GetMe error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
