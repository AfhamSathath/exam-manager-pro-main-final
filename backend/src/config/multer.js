import multer from "multer";
import fs from "fs";
import path from "path";

const uploadRoot = path.join(process.cwd(), "uploads");
const papersPath = path.join(uploadRoot, "papers");
const signaturesPath = path.join(uploadRoot, "signatures");

// Ensure upload directories exist
[papersPath, signaturesPath].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === "paperFile" || file.fieldname === "pdf" || file.fieldname === "originalPdf" || file.fieldname === "finalPdf") cb(null, papersPath);
    else if (file.fieldname === "signatureFile") cb(null, signaturesPath);
    else cb(new multer.MulterError("LIMIT_UNEXPECTED_FILE", file.fieldname));
  },
  filename: (req, file, cb) => {
    // Sanitize filename: remove/replace problematic characters
    // Keep alphanumeric, dots, and hyphens
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext);
    const safeName = name
      .replace(/\s+/g, "_")           // Replace spaces with underscores
      .replace(/[^\w.-]/g, "_")       // Replace special chars with underscores
      .replace(/_+/g, "_")            // Collapse multiple underscores
      .toLowerCase();
    cb(null, `${Date.now()}-${safeName}${ext}`);
  },
});

// File filter
const fileFilter = (req, file, cb) => {
  const allowedTypes = ["application/pdf", "image/png", "image/jpeg"];
  if (!allowedTypes.includes(file.mimetype)) {
    return cb(new Error("Only PDF and image files are allowed"), false);
  }
  cb(null, true);
};


// Max file size 10MB
const limits = { fileSize: 10 * 1024 * 1024 };

// Export Multer middleware
// Use `.fields()` to accept multiple file fields
export const uploadFiles = multer({ storage, fileFilter, limits }).fields([
  { name: "pdf", maxCount: 1 },
  { name: "paperFile", maxCount: 1 },
  { name: "signatureFile", maxCount: 1 },
  { name: "originalPdf", maxCount: 1 },
  { name: "finalPdf", maxCount: 1 },
]);
