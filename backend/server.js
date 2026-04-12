// server.js
import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import path from "path";
import fs from "fs";

import paperRoutes from "./src/routes/paperRoutes.js";
import authRoutes from "./src/routes/authRoutes.js"; // if you have auth routes
import notificationsRoutes from "./src/routes/notificationsRoutes.js";

if (!process.env.JWT_SECRET) {
  console.warn("WARNING: JWT_SECRET is not defined in environment variables!");
}


const app = express();

// -----------------------------
// Middleware
// Custom CORS configuration to allow frontend access
const corsOptions = {
  origin: [
    'http://localhost:8080',
    'http://127.0.0.1:8080',
  
  ],
  credentials: true,
  optionsSuccessStatus: 200,
};

app.use(cors(corsOptions));
app.use(express.json());

// CSP Middleware - Allow proper content security policy for development
app.use((req, res, next) => {
  const isDevelopment = process.env.NODE_ENV !== 'production';
  
  // For development: allow localhost connections
  const connectSrc = isDevelopment 
    ? "'self' http://localhost:* ws://localhost:* ws://127.0.0.1:* https://accounts.google.com"
    : "'self' https://accounts.google.com";
  
  res.setHeader(
    'Content-Security-Policy',
    `
      default-src 'self';
      script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com;
      style-src 'self' 'unsafe-inline';
      img-src 'self' data: https: https://*.googleusercontent.com;
      font-src 'self' data:;
      connect-src ${connectSrc};
      frame-src 'self' https://accounts.google.com;
      object-src 'none';
      base-uri 'self';
      form-action 'self';
    `.replace(/\n/g, '').replace(/\s+/g, ' ').trim()
  );
  next();
});


// -----------------------------
// Static folder for uploaded PDFs
// Chrome DevTools metadata endpoint
app.get("/.well-known/appspecific/com.chrome.devtools.json", (req, res) => {
  res.set('Content-Type', 'application/json');
  res.json({
    "goog": {
      "chrome_web_store_item_id": "chrome-extension://id"
    }
  });
});

// API debug endpoint to test file access
app.get("/api/debug/pdf/:filename", (req, res) => {
  const filename = decodeURIComponent(req.params.filename);
  const filePath = path.join(process.cwd(), "uploads/papers", filename);
  res.json({
    requested: filename,
    fullPath: filePath,
    exists: fs.existsSync(filePath),
    cwd: process.cwd(),
    uploadsDirExists: fs.existsSync(path.join(process.cwd(), "uploads/papers")),
    filesInDir: fs.existsSync(path.join(process.cwd(), "uploads/papers")) 
      ? fs.readdirSync(path.join(process.cwd(), "uploads/papers"))
      : []
  });
});

// Custom PDF serving route with better error handling
app.use("/uploads/papers", (req, res, next) => {
  // Create uploads directory if it doesn't exist
  const uploadsDir = path.join(process.cwd(), "uploads/papers");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  
  // Decode URL-encoded filenames
  req.url = decodeURIComponent(req.url);
  next();
}, express.static(path.join(process.cwd(), "uploads/papers"), {
  setHeaders: (res, filePath, stat) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Cache-Control", "public, max-age=31536000");
  }
}));

// 404 handler for /uploads/papers requests
app.use("/uploads/papers", (req, res) => {
  res.status(404).json({ 
    error: 'PDF not found',
    requested: req.url,
    message: 'The requested PDF file could not be found on the server'
  });
});

// -----------------------------
// Routes
// -----------------------------
app.use("/api/papers", paperRoutes);
app.use("/api/auth", authRoutes); // if you have auth routes
app.use("/api/notifications", notificationsRoutes);

// -----------------------------
// MongoDB connection
// -----------------------------
const PORT = process.env.PORT || 5001;

mongoose
  .connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => {
    console.log("MongoDB connected");
    const PORT = process.env.PORT || 5001;
    const server = app.listen(PORT, "0.0.0.0", () => console.log(`Server running on port ${PORT}`));
    server.once('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is still in use. Please wait a moment and try again, or kill the process holding the port.`);
        process.exit(1);
      }
      throw err;
    });
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err.message);
    process.exit(1);
  });
