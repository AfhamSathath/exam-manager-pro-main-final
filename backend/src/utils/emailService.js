import nodemailer from "nodemailer";
import crypto from "crypto";

// Create transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: process.env.SMTP_PORT || 465,
  secure: true,
  auth: {
    user: process.env.SMTP_USER || "afhamsathath6@gmail.com",
    pass: process.env.SMTP_PASS || "vqoi sefg lqnw qxys",
  },
});

// Generate secure 6-digit OTP
export function generateOTP() {
  return crypto.randomInt(100000, 1000000).toString();
}

// Send OTP
export async function sendOTP(toEmail) {
  try {
    const otp = generateOTP();

    const mailOptions = {
      from: process.env.SMTP_FROM || "afhamsathath6@gmail.com",
      to: toEmail,
      subject: "Your Secure OTP Code",
      html: `
        <div style="font-family:sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          <div style="text-align: center; margin-bottom: 25px;">
            <img src="https://upload.wikimedia.org/wikipedia/en/a/a0/EUSL_logo2.png" alt="EUSL Logo" style="width: 120px; height: auto; margin-bottom: 15px;">
            <h1 style="color: #333; margin: 0; font-size: 22px; font-weight: 700;">Exam Paper Moderation System</h1>
            <p style="color: #666; font-size: 16px; margin: 5px 0 0 0; font-weight: 500;">Faculty of Applied Sciences</p>
          </div>
          <h2 style="color: #333; text-align: center;">OTP Verification</h2>
          <p style="font-size: 16px; color: #555;">Hello,</p>
          <p style="font-size: 16px; color: #555;">Your One-Time Password for secure access is:</p>
          <div style="background: #f4f4f4; padding: 15px; text-align: center; border-radius: 5px; margin: 20px 0;">
            <h1 style="letter-spacing: 5px; font-size: 32px; color: #007bff; margin: 0;">${otp}</h1>
          </div>
          <p style="font-size: 14px; color: #888;">This OTP is valid for 5 minutes. Do not share this code with anyone.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="font-size: 12px; color: #aaa; text-align: center;">© ${new Date().getFullYear()} Exam Manager Pro. All rights reserved.</p>
        </div>
      `,
    };

    const info = await transporter.sendMail(mailOptions);

    return {
      success: true,
      otp,
      messageId: info.messageId,
    };
  } catch (error) {
    console.error("OTP send error:", error);
    return {
      success: false,
      otp: null,
    };
  }
}

// Send Password Reset OTP
export async function sendPasswordResetOTP(toEmail) {
  try {
    const otp = generateOTP();

    const mailOptions = {
      from: process.env.SMTP_FROM || "afhamsathath6@gmail.com",
      to: toEmail,
      subject: "Password Reset Request - Exam Manager Pro",
      html: `
        <div style="font-family:sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          <div style="text-align: center; margin-bottom: 25px;">
            <img src="https://upload.wikimedia.org/wikipedia/en/a/a0/EUSL_logo2.png" alt="EUSL Logo" style="width: 120px; height: auto; margin-bottom: 15px;">
            <h1 style="color: #333; margin: 0; font-size: 22px; font-weight: 700;">Exam Paper Moderation System</h1>
            <p style="color: #666; font-size: 16px; margin: 5px 0 0 0; font-weight: 500;">Faculty of Applied Sciences</p>
          </div>
          <h2 style="color: #333; text-align: center;">Password Reset Request</h2>
          <p style="font-size: 16px; color: #555;">Hello,</p>
          <p style="font-size: 16px; color: #555;">You requested to reset your password. Please use the following code to complete the process:</p>
          <div style="background: #fdf2f2; border: 1px solid #feb2b2; padding: 15px; text-align: center; border-radius: 5px; margin: 20px 0;">
            <h1 style="letter-spacing: 5px; font-size: 32px; color: #c53030; margin: 0;">${otp}</h1>
          </div>
          <p style="font-size: 14px; color: #888;">This code is valid for 10 minutes. If you did not request a password reset, please ignore this email or contact support.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="font-size: 12px; color: #aaa; text-align: center;">© ${new Date().getFullYear()} Exam Manager Pro. All rights reserved.</p>
        </div>
      `,
    };

    const info = await transporter.sendMail(mailOptions);

    return {
      success: true,
      otp,
      messageId: info.messageId,
    };
  } catch (error) {
    console.error("Password reset OTP send error:", error);
    return {
      success: false,
      otp: null,
    };
  }
}

/**
 * Send Password Reset Success Notification
 * @param {string} toEmail 
 */
export async function sendPasswordResetSuccessEmail(toEmail) {
  try {
    const mailOptions = {
      from: process.env.SMTP_FROM || "afhamsathath6@gmail.com",
      to: toEmail,
      subject: "Password Reset Successful - Exam Manager Pro",
      html: `
        <div style="font-family:sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          <div style="text-align: center; margin-bottom: 25px;">
            <img src="https://upload.wikimedia.org/wikipedia/en/a/a0/EUSL_logo2.png" alt="EUSL Logo" style="width: 120px; height: auto; margin-bottom: 15px;">
            <h1 style="color: #333; margin: 0; font-size: 22px; font-weight: 700;">Exam Paper Moderation System</h1>
            <p style="color: #666; font-size: 16px; margin: 5px 0 0 0; font-weight: 500;">Faculty of Applied Sciences</p>
          </div>
          <div style="text-align: center; padding: 20px; background: #f0fff4; border: 1px solid #c6f6d5; border-radius: 8px;">
            <h2 style="color: #2f855a; margin-top: 0;">Password Reset Successful!</h2>
            <p style="font-size: 16px; color: #555;">Hello,</p>
            <p style="font-size: 16px; color: #555; line-height: 1.6;">Your password for your **Exam Manager Pro** account has been successfully reset. You can now log in with your new password.</p>
            <div style="margin-top: 25px;">
              <a href="${process.env.FRONTEND_URL || 'http://localhost:8080'}/login" 
                 style="background: #38a169; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">
                Sign In Now
              </a>
            </div>
          </div>
          <p style="font-size: 14px; color: #e53e3e; margin-top: 20px; background: #fff5f5; padding: 10px; border-radius: 5px;">
            <strong>Important:</strong> If you did not perform this change, please contact your administrator immediately.
          </p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="font-size: 12px; color: #aaa; text-align: center;">© ${new Date().getFullYear()} Exam Manager Pro. All rights reserved.</p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    return { success: true };
  } catch (error) {
    console.error("Password reset success email error:", error);
    return { success: false };
  }
}

export async function sendWorkflowEmail(toEmail, recipientName, subject, message, actionText = "Access Dashboard", actionUrl = "/login") {
  try {
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:8080';
    const finalUrl = actionUrl.startsWith('http') ? actionUrl : `${baseUrl}${actionUrl}`;

    const mailOptions = {
      from: process.env.SMTP_FROM || "afhamsathath6@gmail.com",
      to: toEmail,
      subject: `Exam System: ${subject}`,
      html: `
        <div style="font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
          <!-- Header -->
          <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid #3182ce; padding-bottom: 20px;">
            <img src="https://upload.wikimedia.org/wikipedia/en/a/a0/EUSL_logo2.png" alt="EUSL Logo" style="width: 100px; height: auto; margin-bottom: 10px;">
            <h1 style="color: #2d3748; margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.025em;">Exam Paper Moderation</h1>
            <p style="color: #4a5568; font-size: 14px; margin: 5px 0 0 0; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em;">Faculty of Applied Sciences</p>
          </div>

          <!-- Body -->
          <div style="padding: 10px 0;">
            <p style="font-size: 16px; color: #1a202c; font-weight: 600;">Dear ${recipientName},</p>
            
            <div style="background: #f7fafc; border-left: 4px solid #3182ce; padding: 20px; margin: 20px 0; border-radius: 0 8px 8px 0;">
              <p style="font-size: 16px; color: #2d3748; line-height: 1.6; margin: 0;">${message}</p>
            </div>

            <!-- Action Button -->
            <div style="margin-top: 35px; text-align: center;">
              <a href="${finalUrl}" 
                 style="background: linear-gradient(135deg, #3182ce 0%, #2b6cb0 100%); color: white; padding: 14px 35px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; display: inline-block; transition: all 0.3s ease; box-shadow: 0 4px 14px 0 rgba(49, 130, 206, 0.39);">
                ${actionText}
              </a>
            </div>
            
            <p style="font-size: 14px; color: #718096; margin-top: 30px; line-height: 1.5;">
              You can track the progress of this paper through your dashboard. If you have any questions, please contact the coordinator.
            </p>
          </div>

          <!-- Footer -->
          <hr style="border: none; border-top: 1px solid #edf2f7; margin: 30px 0;">
          <div style="text-align: center;">
            <p style="font-size: 12px; color: #a0aec0; margin-bottom: 5px;">This is an automated notification from the EUSL Exam Paper Management System.</p>
            <p style="font-size: 12px; color: #a0aec0; margin: 0;">© ${new Date().getFullYear()} EUSL Faculty of Applied Sciences. All rights reserved.</p>
          </div>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    return { success: true };
  } catch (error) {
    console.error("Workflow Email send error:", error);
    return { success: false };
  }
}

export async function sendLoginNotificationEmail(toEmail, name, roles) {
  try {
    const roleString = Array.isArray(roles) ? roles.join(", ") : roles;
    const loginTime = new Date().toLocaleString("en-US", {
      timeZone: "Asia/Colombo",
      dateStyle: "full",
      timeStyle: "short",
    });

    const mailOptions = {
      from: process.env.SMTP_FROM || "afhamsathath6@gmail.com",
      to: toEmail,
      subject: "Security Alert: New Login to Exam Manager Pro",
      html: `
        <div style="font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 16px; background: #ffffff; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);">
          <!-- Header -->
          <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid #ed8936; padding-bottom: 20px;">
            <img src="https://upload.wikimedia.org/wikipedia/en/a/a0/EUSL_logo2.png" alt="EUSL Logo" style="width: 80px; height: auto; margin-bottom: 12px;">
            <h1 style="color: #2d3748; margin: 0; font-size: 22px; font-weight: 800;">Recent Login Activity</h1>
          </div>
          
          <!-- Content -->
          <div style="padding: 10px 0;">
            <p style="font-size: 16px; color: #1a202c; font-weight: 600;">Hello ${name},</p>
            <p style="font-size: 15px; color: #4a5568; line-height: 1.6;">
              We noticed a successful login for your **Exam Manager Pro** account. To ensure your account is secure, we're providing you with these details:
            </p>
            
            <div style="background: #fffaf0; border: 1px solid #feebc8; padding: 20px; border-radius: 12px; margin: 25px 0;">
              <table style="width: 100%; font-size: 14px; color: #744210; border-spacing: 0 8px;">
                <tr>
                  <td style="width: 80px;"><strong>Role:</strong></td>
                  <td style="text-transform: capitalize; color: #9c4221; font-weight: 600;">${roleString}</td>
                </tr>
                <tr>
                  <td><strong>Time:</strong></td>
                  <td style="font-weight: 600;">${loginTime} (SL Time)</td>
                </tr>
                <tr>
                  <td><strong>Status:</strong></td>
                  <td style="color: #38a169; font-weight: bold;">✔ Authorized</td>
                </tr>
              </table>
            </div>

            
          
            <p style="font-size: 13px; color: #718096; margin-top: 35px; line-height: 1.5; border-top: 1px solid #edf2f7; padding-top: 20px;">
              Your security is our priority. This alert helps prevent unauthorized access to the Faculty Exam Repository.
            </p>
          </div>

          <!-- Footer -->
          <div style="text-align: center; margin-top: 20px;">
            <p style="font-size: 11px; color: #a0aec0; margin: 0;">© ${new Date().getFullYear()} EUSL Faculty of Applied Sciences. All rights reserved.</p>
          </div>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    return { success: true };
  } catch (error) {
    console.error("Login notification email error:", error);
    return { success: false };
  }
}

export default sendOTP;
