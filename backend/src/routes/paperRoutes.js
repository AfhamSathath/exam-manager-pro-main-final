import express from "express";
import path from "path";

import {
  createPaper,
  submitPaper,
  updatePaper,
  deletePaper,
  getAllPapers,
  getPaperById,
  getPendingReview,
  getUnderSupervision,
  getModeratedPapers,
  getPendingApproval,
  getApprovedPapers,
  getAvailableExaminers,
  examinerModerate,
  hodApprove,
  hodReject,
  lecturerSendToHOD,
  markAsPrinted,
  getCoursesByDepartment,
} from "../controllers/paperController.js";

import { protect, authorize } from "../middleware/auth.js";
import { uploadFiles } from "../config/multer.js";

const router = express.Router();

// Create wrapper for single file upload with sanitization
// Map "pdf" field to "paperFile" for create/update operations
const uploadPaperFile = (req, res, next) => {
  uploadFiles(req, res, (err) => {
    if (err) return res.status(400).json({ message: err.message });
    // Map uploaded files to the expected field
    if (req.files?.pdf) {
      req.file = req.files.pdf[0];
    } else if (req.files?.paperFile) {
      req.file = req.files.paperFile[0];
    }
    next();
  });
};

// Upload for moderate endpoint (approvedPdf handling)
const uploadApprovedPdf = (req, res, next) => {
  uploadFiles(req, res, (err) => {
    if (err) return res.status(400).json({ message: err.message });
    // Map uploaded files to the expected field
    if (req.files?.finalPdf) {
      req.file = req.files.finalPdf[0];
    }
    next();
  });
};

// -----------------------------
// Lecturer routes
// -----------------------------
router.post(
  "/",
  protect,
  authorize("lecturer"),
  uploadPaperFile,
  createPaper
);

router.patch(
  "/:id/submit",
  protect,
  authorize("lecturer"),
  submitPaper
);

router.patch(
  "/:id",
  protect,
  authorize("lecturer"),
  uploadPaperFile,
  updatePaper
);

router.delete(
  "/:id",
  protect,
  authorize("lecturer"),
  deletePaper
);

router.patch(
  "/:id/send-to-hod",
  protect,
  authorize("lecturer"),
  uploadApprovedPdf,
  lecturerSendToHOD
);

// -----------------------------
// Paper list filters
// -----------------------------
router.get("/pending-review/:id?", protect, authorize("examiner", "under_supervision"), getPendingReview);
router.get("/moderated/:id?", protect, authorize("examiner", "under_supervision"), getModeratedPapers);
router.get("/pending-approval/:id?", protect, authorize("hod"), getPendingApproval);
router.get("/approved/:id?", protect, authorize("hod", "lecturer", "examiner"), getApprovedPapers);
router.get("/under-supervision/:id?", protect, authorize("examiner", "under_supervision"), getUnderSupervision);
router.get("/available-examiners", protect, authorize("lecturer", "examiner", "under_supervision"), getAvailableExaminers);

// -----------------------------
// Examiner routes
// -----------------------------
router.patch(
  "/:id/moderate",
  protect,
  authorize("lecturer", "examiner", "under_supervision"),
  uploadApprovedPdf,
  examinerModerate
);

router.patch(
  "/:id/revision",
  protect,
  authorize("examiner"),
  (req, res, next) => {
    req.body.action = "revision";
    next();
  },
  examinerModerate
);

router.patch(
  "/:id/approve/examiner",
  protect,
  authorize("examiner"),
  (req, res, next) => {
    req.body.action = "approve";
    next();
  },
  examinerModerate
);

// -----------------------------
// HOD routes
// -----------------------------
router.patch(
  "/:id/approve",
  protect,
  authorize("hod"),
  hodApprove
);

router.patch(
  "/:id/reject",
  protect,
  authorize("hod"),
  hodReject
);

router.patch(
  "/:id/approve/hod",
  protect,
  authorize("hod"),
  hodApprove
);

router.patch(
  "/:id/print",
  protect,
  authorize("hod"),
  markAsPrinted
);

// -----------------------------
// Public routes (for listing/fetching)
// -----------------------------
router.get("/courses/by-department", getCoursesByDepartment);
router.get("/", protect, getAllPapers);
router.get("/:id", protect, getPaperById);

export default router;
