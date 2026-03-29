import express from "express";
import { register, login, verifyOTP, resendOTP } from "../controllers/authController.js";
import { protect, authorize } from "../middleware/auth.js";
import { getMe, getUsers } from "../controllers/userController.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/verify-otp", verifyOTP);
router.post("/resend-otp", resendOTP);
router.get("/me", protect, getMe);
router.get("/users", protect, authorize("lecturer", "examiner", "hod", "admin"), getUsers);

export default router;
