// backend/models/userModel.js
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  roles: [{ type: String, enum: ["lecturer", "examiner", "under_supervision", "hod", "admin"], default: ["lecturer"] }],
  department: { type: String, required: true }, // important: used by HOD filtering
  year: { type: String }, // for examiners: the year they examine
  semester: { type: String }, // for examiners: the semester they examine
  courses: [{ type: String }], // for examiners: array of course names they can examine
  otp: { type: String }, 
  otpExpires: { type: Date },
  isVerified: { type: Boolean, default: false },
}, { timestamps: true });

// hash password before save
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.matchPassword = async function (entered) {
  return bcrypt.compare(entered, this.password);
};

export default mongoose.model("User", userSchema);
