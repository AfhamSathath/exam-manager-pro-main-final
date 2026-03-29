import { sendOTP } from "./src/utils/emailService.js";
import dotenv from "dotenv";
dotenv.config();

console.log("Testing email sending to afhamsathath6@gmail.com...");

try {
  const res = await sendOTP("afhamsathath6@gmail.com");
  console.log("Result:", JSON.stringify(res, null, 2));
} catch (err) {
  console.error("FATAL ERROR in test script:", err);
}

process.exit(0);
