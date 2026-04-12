import Paper from "../models/paperModel.js";
import User from "../models/userModel.js";
import Notification from "../models/Notification.js";
import fs from "fs";
import path from "path";
import { sendWorkflowEmail } from "../utils/emailService.js";

const sendNotification = async ({ userId, title, message, emailData = null, actionText = "Access Dashboard", actionUrl = "/login" }) => {
  try {
    if (!userId) return;
    await Notification.create({ userId, title, message });

    if (emailData) {
      const { email, name, subject } = emailData;
      if (email && name) {
        await sendWorkflowEmail(email, name, subject || title, message, actionText, actionUrl);
      }
    }
  } catch (err) {
    console.error("Error creating notification/email", err);
  }
};

const addSignature = (paper, role, user, action, comment = "") => {
  if (!paper.signatures) paper.signatures = [];
  paper.signatures.push({
    role,
    userId: user?._id,
    name: user?.name,
    action,
    comment,
    signedAt: new Date(),
  });
};

const addModerationComment = (paper, user, action, comment = "") => {
  if (!paper.moderationComments) paper.moderationComments = [];
  paper.moderationComments.push({
    commentByName: user?.name || 'Unknown',
    role: user?.role || 'unknown',
    comment: `${action}${comment ? `: ${comment}` : ""}`,
    createdAt: new Date(),
  });
};

const normalizePdfPath = (rawPath) => {
  if (!rawPath || typeof rawPath !== "string") return "";

  let normalized = rawPath.replace(/\\/g, "/").trim();
  const lower = normalized.toLowerCase();

  const uploadsIdx = lower.indexOf("uploads/papers");
  if (uploadsIdx >= 0) {
    normalized = normalized.slice(uploadsIdx);
  } else {
    const uploadsPrefix = lower.indexOf("uploads/");
    if (uploadsPrefix >= 0) {
      normalized = normalized.slice(uploadsPrefix);
    } else {
      // Strip drive path (Windows absolute) and preserve remainder
      normalized = normalized.replace(/^[a-zA-Z]:\/+/, "");
    }
  }

  normalized = normalized.replace(/^\/+/, "");

  if (!normalized.toLowerCase().startsWith("uploads/papers")) {
    const fileName = normalized.split("/").pop();
    if (!fileName) return "";
    normalized = `uploads/papers/${fileName}`;
  }

  return normalized;
};

// -----------------------------
// Create Paper (draft)
// -----------------------------
export const createPaper = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "PDF required" });

    const { year, semester, courseName, paperType, supervisorId, status = "draft" } = req.body;
    // Store normalized relative path from root (e.g., uploads/papers/filename.pdf)
    const pdfUrl = normalizePdfPath(req.file.path);

    let nextStatus = status;
    if (status === "pending_moderation" && supervisorId) {
      nextStatus = "under_supervision";
    }

    const paper = await Paper.create({
      year,
      semester,
      courseName,
      paperType,
      lecturerId: req.user?._id,
      supervisorId: supervisorId || null,
      pdfUrl,
      status: nextStatus,
      currentVersion: 1,
      signatures: [],
    });

    if (nextStatus === "under_supervision") {
      const supervisor = await User.findById(supervisorId).select("email name").lean();
      await sendNotification({
        userId: String(supervisorId),
        title: "New paper assigned",
        message: `The exam paper for "${courseName}" has been assigned to you for supervision. Please review the content and provide your feedback.`,
        emailData: supervisor ? { email: supervisor.email, name: supervisor.name } : null,
        actionText: "Review Paper",
        actionUrl: `/dashboard/review/${paper._id}`
      });
    } else if (nextStatus === "pending_moderation") {
      const examiners = await User.find({ role: "examiner", department: req.user?.department }).select("_id email name").lean();
      for (const ex of examiners) {
        await sendNotification({
          userId: String(ex._id),
          title: "New paper pending moderation",
          message: `${courseName} is ready for review`,
          emailData: { email: ex.email, name: ex.name },
          actionText: "Moderate Paper",
          actionUrl: `/dashboard/review/${paper._id}`
        });
      }
    }

    addSignature(paper, "lecturer", req.user, `submitted_${nextStatus}`, "Initial submission");
    await paper.save();
    res.status(201).json(paper);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

// -----------------------------
// Submit Paper (draft → pending_moderation)
// -----------------------------
export const submitPaper = async (req, res) => {
  try {
    const paper = await Paper.findById(req.params.id);
    if (!paper) return res.status(404).json({ message: "Paper not found" });

    if (!["draft", "revision_required"].includes(paper.status))
      return res.status(400).json({ message: `Cannot submit paper in status '${paper.status}'` });

    if (paper.supervisorId) {
      paper.status = "under_supervision";
      paper.currentVersion = (paper.currentVersion || 1) + 1;
      addSignature(paper, "lecturer", req.user, "submitted_to_supervisor", "Submitted to under supervision");
      addModerationComment(paper, req.user, "submitted_to_supervisor", "Lecturer submitted revised paper to supervisor");
      await paper.save();

      const supervisor = await User.findById(paper.supervisorId).select("email name").lean();
      await sendNotification({
        userId: String(paper.supervisorId),
        title: "Paper awaiting your review",
        message: `A revised version of "${paper.courseName}" has been submitted for your supervision. Please re-examine the changes.`,
        emailData: supervisor ? { email: supervisor.email, name: supervisor.name } : null,
        actionText: "Review Revisions",
        actionUrl: `/dashboard/review/${paper._id}`
      });

      return res.json({ message: "Submitted to under supervision", paper });
    }

    paper.status = "pending_moderation";
    paper.currentVersion = (paper.currentVersion || 1) + 1;
    addSignature(paper, "lecturer", req.user, "submitted_to_examiner", "Submitted to examiner");
    addModerationComment(paper, req.user, "submitted_to_examiner", "Lecturer submitted paper to 2nd examiner");
    await paper.save();

    const examiners = await User.find({ role: "examiner", department: req.user?.department }).select("_id email name").lean();
    for (const ex of examiners) {
      await sendNotification({
        userId: String(ex._id),
        title: "Paper pending moderation",
        message: `The exam paper for "${paper.courseName}" is now ready for moderation. Please review the submitted paper and provide your feedback.`,
        emailData: { email: ex.email, name: ex.name },
        actionText: "Moderate Paper",
        actionUrl: `/dashboard/review/${paper._id}`
      });
    }

    res.json({ message: "Submitted for moderation", paper });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// -----------------------------
// Update Paper
// -----------------------------
export const updatePaper = async (req, res) => {
  try {
    const paper = await Paper.findById(req.params.id);
    if (!paper) return res.status(404).json({ message: "Paper not found" });

    const { year, semester, courseName, paperType } = req.body;

    if (req.file && paper.pdfUrl) {
      const fullPath = path.join(process.cwd(), paper.pdfUrl);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    }
    if (req.file) {
      // Store normalized relative path from root (e.g., uploads/papers/filename.pdf)
      paper.pdfUrl = normalizePdfPath(req.file.path);
    }

    paper.year = year || paper.year;
    paper.semester = semester || paper.semester;
    paper.courseName = courseName || paper.courseName;
    paper.paperType = paperType || paper.paperType;

    const updated = await paper.save();
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

// -----------------------------
// Delete Paper
// -----------------------------
export const deletePaper = async (req, res) => {
  try {
    const paper = await Paper.findById(req.params.id);
    if (!paper) return res.status(404).json({ message: "Paper not found" });

    if (paper.pdfUrl) {
      const fullPath = path.join(process.cwd(), paper.pdfUrl);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    }
    await paper.deleteOne();
    res.json({ message: "Deleted successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// -----------------------------
// Get All / Get by ID
// -----------------------------
export const getAllPapers = async (req, res) => {
  try {
    const papers = await Paper.find()
      .populate("lecturerId", "name email department")
      .populate("supervisorId", "name email department")
      .populate("examinerId", "name email department")
      .sort({ createdAt: -1 });
    res.json(papers);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getPaperById = async (req, res) => {
  try {
    const paper = await Paper.findById(req.params.id)
      .populate("lecturerId", "name email department")
      .populate("supervisorId", "name email department")
      .populate("examinerId", "name email department");
    if (!paper) return res.status(404).json({ message: "Paper not found" });
    res.json(paper);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getPendingReview = async (req, res) => {
  try {
    const currentUser = req.user;
    if (!currentUser) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    let query = {};

    if (currentUser.role === "examiner") {
      query = {
        status: "pending_moderation",
        examinerId: currentUser._id,
      };
    } else if (currentUser.role === "under_supervision") {
      query = {
        status: { $in: ["under_supervision", "revision_required"] },
        supervisorId: currentUser._id,
      };
    } else {
      // fallback for users with broader access (e.g., admins/HODs)
      query = { status: "pending_moderation" };
    }

    const papers = await Paper.find(query)
      .populate("lecturerId", "name email department")
      .populate("supervisorId", "name email department")
      .populate("examinerId", "name email department")
      .sort({ createdAt: -1 });

    res.json(papers);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getUnderSupervision = async (req, res) => {
  try {
    const pathSupervisorId = req.params.id;
    const currentUser = req.user;
    const supervisorId = pathSupervisorId || currentUser?._id;

    const query = { status: { $in: ["under_supervision", "revision_required"] } };
    if (supervisorId) query.supervisorId = supervisorId;

    const papers = await Paper.find(query)
      .populate("lecturerId", "name email department")
      .populate("supervisorId", "name email department")
      .populate("examinerId", "name email department")
      .sort({ createdAt: -1 });
    res.json(papers);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getModeratedPapers = async (req, res) => {
  try {
    const examinerId = req.params.id;
    const query = { status: { $in: ["pending_moderation", "pending_approval", "revision_required"] } };
    const papers = await Paper.find(query)
      .populate("lecturerId", "name email department")
      .populate("supervisorId", "name email department")
      .populate("examinerId", "name email department")
      .sort({ createdAt: -1 });
    const userDept = req.user?.department;
    const filtered = userDept ? papers.filter(p => p.lecturerId?.department === userDept) : papers;
    res.json(filtered);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getPendingApproval = async (req, res) => {
  try {
    const papers = await Paper.find({ status: "pending_approval" })
      .populate("lecturerId", "name email department")
      .populate("supervisorId", "name email department")
      .populate("examinerId", "name email department")
      .sort({ createdAt: -1 });
    const userDept = req.user?.department;
    const filtered = userDept ? papers.filter(p => p.lecturerId?.department === userDept) : papers;
    res.json(filtered);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getApprovedPapers = async (req, res) => {
  try {
    const papers = await Paper.find({ status: { $in: ["approved", "printed"] } })
      .populate("lecturerId", "name email department")
      .populate("supervisorId", "name email department")
      .populate("examinerId", "name email department")
      .sort({ createdAt: -1 });
    const userDept = req.user?.department;
    const filtered = userDept ? papers.filter(p => p.lecturerId?.department === userDept) : papers;
    res.json(filtered);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// -----------------------------
// Get available examiners for department and course
// -----------------------------
const escapeRegex = (text = "") => {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

export const getAvailableExaminers = async (req, res) => {
  try {
    const { courseName } = req.query;
    let query = {
      role: "examiner",
      department: req.user?.department,
    };

    // If courseName is provided, filter examiners who can examine this course (exact match, case-insensitive)
    if (courseName) {
      const normalizedCourse = String(courseName).trim();
      if (normalizedCourse) {
        const courseRegex = new RegExp(`^${escapeRegex(normalizedCourse)}$`, "i");
        query.$or = [
          { courses: { $in: [courseRegex] } },
          { "courses.name": courseRegex },
          { "courses.code": courseRegex },
        ];
      }
    }

    const examiners = await User.find(query)
      .select("_id name email courses")
      .sort({ name: 1 });

    res.json(examiners);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// -----------------------------
// Examiner moderates paper (under_supervision/pending_moderation -> revision_required/pending_approval)
// -----------------------------
export const examinerModerate = async (req, res) => {
  try {
    const paper = await Paper.findById(req.params.id);
    if (!paper) return res.status(404).json({ message: "Paper not found" });

    const { action, comment } = req.body;
    const actorRole = req.user?.role;

    if (!paper.status || !["pending_moderation", "under_supervision", "supervisor_approved"].includes(paper.status)) {
      return res.status(400).json({ message: "Cannot moderate this paper" });
    }

    const addJournal = (status) => {
      addSignature(paper, actorRole, req.user, status, comment || "");
      addModerationComment(paper, req.user, status, comment || "");
    };

    const notifyExaminerTeam = async () => {
      const examiners = await User.find({ role: "examiner", department: paper.lecturerId?.department || req.user?.department }).select("_id").lean();
      for (const ex of examiners) {
        await sendNotification({
          userId: String(ex._id),
          title: "Paper pending moderation",
          message: `${paper.courseName} is ready for 2nd examiner review`,
        });
      }
    };

    if (paper.status === "under_supervision") {
      if (actorRole !== "under_supervision" && actorRole !== "examiner") {
        return res.status(403).json({ message: "Unauthorized to handle under supervision paper" });
      }

      if (action === "approve") {
        paper.status = "supervisor_approved";
        addJournal("approved_under_supervision");
        await paper.save();

        const lecturer = await User.findById(paper.lecturerId).select("email name").lean();
        await sendNotification({
          userId: String(paper.lecturerId),
          title: "Under supervision approved",
          message: `The paper for "${paper.courseName}" has been approved by the supervisor. It is now ready for you to select an examiner for final moderation.`,
          emailData: lecturer ? { email: lecturer.email, name: lecturer.name } : null,
          actionText: "Select Examiner",
          actionUrl: `/dashboard/papers/${paper._id}`
        });

        return res.json({ message: "Under supervision approved; awaiting lecturer to assign examiner", paper });
      }

      if (action === "revision") {
        paper.status = "revision_required";
        addJournal("revision_requested_by_supervisor");
        await paper.save();

        const lecturer = await User.findById(paper.lecturerId).select("email name").lean();
        await sendNotification({
          userId: String(paper.lecturerId),
          title: "Revision requested by supervisor",
          message: `The supervisor has requested revisions for "${paper.courseName}". Please check the comments and update the paper.`,
          emailData: lecturer ? { email: lecturer.email, name: lecturer.name } : null,
          actionText: "View Feedback",
          actionUrl: `/dashboard/papers/${paper._id}`
        });

        return res.json({ message: "Revision requested", paper });
      }

      if (action === "reject") {
        paper.status = "rejected";
        addJournal("rejected_by_supervisor");
        await paper.save();

        const lecturer = await User.findById(paper.lecturerId).select("email name").lean();
        await sendNotification({
          userId: String(paper.lecturerId),
          title: "Paper rejected by supervisor",
          message: `${paper.courseName} was rejected by under-supervision reviewer`,
          emailData: lecturer ? { email: lecturer.email, name: lecturer.name } : null,
        });

        return res.json({ message: "Paper rejected", paper });
      }

      return res.status(400).json({ message: "Invalid under supervision action" });
    }

    if (paper.status === "supervisor_approved") {
      if (actorRole !== "lecturer") {
        return res.status(403).json({ message: "Only lecturer can send paper to examiner after supervisor approval" });
      }

      if (action === "send_to_examiner") {
        const { examinerId } = req.body;
        if (!examinerId) {
          return res.status(400).json({ message: "Please select an examiner" });
        }

        const normalizedCourseForExaminer = String(paper.courseName || "").trim();
        const examinerQuery = {
          _id: examinerId,
          role: "examiner",
          department: req.user?.department,
        };

        if (normalizedCourseForExaminer) {
          examinerQuery.$or = [
            { courses: { $in: [new RegExp(`^${escapeRegex(normalizedCourseForExaminer)}$`, "i")] } },
            { "courses.name": new RegExp(`^${escapeRegex(normalizedCourseForExaminer)}$`, "i") },
            { "courses.code": new RegExp(`^${escapeRegex(normalizedCourseForExaminer)}$`, "i") },
          ];
        }

        const selectedExaminer = await User.findOne(examinerQuery);

        if (!selectedExaminer) {
          return res.status(400).json({ message: "Invalid examiner selected for this course" });
        }

        paper.status = "pending_moderation";
        paper.examinerId = examinerId;
        addJournal("sent_to_examiner");
        await paper.save();

        const examiner = await User.findById(examinerId).select("email name").lean();
        await sendNotification({
          userId: String(examinerId),
          title: "New paper assigned for moderation",
          message: `You have been selected as the 2nd examiner for "${paper.courseName}". Please proceed to moderate the paper.`,
          emailData: examiner ? { email: examiner.email, name: examiner.name } : null,
          actionText: "Moderate Paper",
          actionUrl: `/dashboard/review/${paper._id}`
        });

        const lecturer = await User.findById(paper.lecturerId).select("email name").lean();
        await sendNotification({
          userId: String(paper.lecturerId),
          title: "Paper sent to examiner",
          message: `${paper.courseName} has been forwarded to selected examiner`,
          emailData: lecturer ? { email: lecturer.email, name: lecturer.name } : null,
        });

        return res.json({ message: "Sent to selected examiner", paper });
      }

      return res.status(400).json({ message: "Invalid action for supervisor approved paper" });
    }

    // pending_moderation path (examiner)
    if (actorRole !== "examiner" && actorRole !== "lecturer") {
      return res.status(403).json({ message: "Unauthorized to moderate this paper" });
    }

    if (action === "supervise") {
      paper.status = "under_supervision";
      addJournal("sent_under_supervision");
      await paper.save();

      const sendTo = paper.supervisorId || paper.lecturerId;
      const recipient = await User.findById(sendTo).select("email name").lean();
      await sendNotification({
        userId: String(sendTo),
        title: "Paper under supervision",
        message: `${paper.courseName} has been moved for under supervision`,
        emailData: recipient ? { email: recipient.email, name: recipient.name } : null,
      });

      return res.json({ message: "Paper forwarded to supervision", paper });
    }

    if (action === "approve") {
      paper.status = "pending_approval";
      paper.examinerId = req.user?._id;
      
      // If examiner uploads an approved PDF, store it
      if (req.file) {
        const approvedPdfUrl = normalizePdfPath(req.file.path);
        paper.approvedPdfUrl = approvedPdfUrl;
      } else {
        // Store the current PDF as approved version
        paper.approvedPdfUrl = paper.pdfUrl;
      }
      
      addJournal("approved_by_examiner");
      await paper.save();

      // Notify lecturer that examiner approved, they can now send to HOD
      const lecturer = await User.findById(paper.lecturerId).select("email name").lean();
      await sendNotification({
        userId: String(paper.lecturerId),
        title: "Paper approved by examiner",
        message: `Excellent news! The 2nd examiner has approved "${paper.courseName}". You can now proceed to send the paper to the HOD for final approval.`,
        emailData: lecturer ? { email: lecturer.email, name: lecturer.name } : null,
        actionText: "Send to HOD",
        actionUrl: `/dashboard/papers/${paper._id}`
      });

      return res.json({ message: "Paper approved by examiner. Lecturer can send to HOD", paper });
    }

    if (action === "revision") {
      paper.status = "revision_required";
      paper.examinerId = req.user?._id;
      addJournal("revision_requested_by_examiner");
      await paper.save();

      const lecturer = await User.findById(paper.lecturerId).select("email name").lean();
      await sendNotification({
        userId: String(paper.lecturerId),
        title: "Revision requested by examiner",
        message: `The 2nd examiner has requested revisions for "${paper.courseName}". Please check their feedback and submit the corrected version.`,
        emailData: lecturer ? { email: lecturer.email, name: lecturer.name } : null,
        actionText: "Check Feedback",
        actionUrl: `/dashboard/papers/${paper._id}`
      });

      return res.json({ message: "Revision requested", paper });
    }

    if (action === "reject") {
      paper.status = "rejected";
      paper.examinerId = req.user?._id;
      addJournal("rejected_by_examiner");
      await paper.save();

      const lecturer = await User.findById(paper.lecturerId).select("email name").lean();
      await sendNotification({
        userId: String(paper.lecturerId),
        title: "Paper rejected by examiner",
        message: `${paper.courseName} was rejected by examiner`,
        emailData: lecturer ? { email: lecturer.email, name: lecturer.name } : null,
      });

      return res.json({ message: "Paper rejected", paper });
    }

    res.status(400).json({ message: "Invalid action" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// -----------------------------
// HOD approves paper (pending_approval → approved)
// -----------------------------
export const hodApprove = async (req, res) => {
  try {
    const paper = await Paper.findById(req.params.id);
    if (!paper) return res.status(404).json({ message: "Paper not found" });

    if (paper.status !== "pending_approval") return res.status(400).json({ message: "Cannot approve this paper" });

    paper.status = "approved";
    addSignature(paper, "hod", req.user, "approved", req.body.comment || "");
    await paper.save();

    // notify lecturer
    const lecturer = await User.findById(paper.lecturerId).select("email name").lean();
    await sendNotification({
      userId: String(paper.lecturerId),
      title: "Paper fully approved",
      message: `Congratulations! The HOD has granted final approval for "${paper.courseName}". The paper is now being processed for printing.`,
      emailData: lecturer ? { email: lecturer.email, name: lecturer.name } : null,
      actionText: "View Approved Paper",
      actionUrl: `/dashboard/papers/${paper._id}`
    });

    // notify exam department for print
    const examDept = await User.find({ role: "examiner", department: req.user?.department }).select("_id email name").lean();
    for (const person of examDept) {
      await sendNotification({
        userId: String(person._id),
        title: "Paper ready for printing",
        message: `Final approval for "${paper.courseName}" has been received from the HOD. Please proceed with the confidential printing process.`,
        emailData: { email: person.email, name: person.name },
        actionText: "Open Repository",
        actionUrl: `/dashboard/repository`
      });
    }

    res.json({ message: "HOD approved; exam department notified", paper });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const hodReject = async (req, res) => {
  try {
    const paper = await Paper.findById(req.params.id);
    if (!paper) return res.status(404).json({ message: "Paper not found" });

    if (paper.status !== "pending_approval") return res.status(400).json({ message: "Cannot reject this paper" });

    paper.status = "rejected";
    addSignature(paper, "hod", req.user, "rejected", req.body.comment || "");
    await paper.save();

    const lecturer = await User.findById(paper.lecturerId).select("email name").lean();
    await sendNotification({
      userId: paper.lecturerId || "",
      title: "Board-Level Revision/Rejection",
      message: `The HOD has rejected or requested major board-level changes for "${paper.courseName}". Please check the report immediately.`,
      emailData: lecturer ? { email: lecturer.email, name: lecturer.name } : null,
      actionText: "Check Report",
      actionUrl: `/dashboard/papers/${paper._id}`
    });

    res.json({ message: "HOD rejected", paper });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// -----------------------------
// Lecturer sends paper to HOD with final PDFs
// -----------------------------
export const lecturerSendToHOD = async (req, res) => {
  try {
    const paper = await Paper.findById(req.params.id);
    if (!paper) return res.status(404).json({ message: "Paper not found" });

    if (paper.status !== "pending_approval") return res.status(400).json({ message: "Cannot send this paper to HOD" });

    // Check if examiner-approved PDF exists
    if (!paper.approvedPdfUrl) {
      return res.status(400).json({ message: "No examiner-approved PDF available. Cannot send to HOD." });
    }

    // Prevent uploading a different final PDF - must use examiner-approved version
    if (req.files?.finalPdf && req.files.finalPdf[0]) {
      return res.status(400).json({ message: "Cannot upload new final PDF. Must use examiner-approved version." });
    }

    // Handle original PDF upload
    if (req.files?.originalPdf && req.files.originalPdf[0]) {
      // Delete old original PDF if it exists
      if (paper.pdfUrl) {
        const oldOriginalPath = path.join(process.cwd(), paper.pdfUrl);
        if (fs.existsSync(oldOriginalPath)) fs.unlinkSync(oldOriginalPath);
      }
      // Store the new original PDF
      const originalPdfUrl = normalizePdfPath(req.files.originalPdf[0].path);
      paper.pdfUrl = originalPdfUrl;
    }

    // Status remains pending_approval for HOD to see
    addSignature(paper, "lecturer", req.user, "sent_to_hod", "Sent to HOD with original PDF and examiner-approved final PDF");
    await paper.save();

    // Notify HOD
    const hods = await User.find({ role: "hod", department: req.user?.department }).select("_id email name").lean();
    for (const hod of hods) {
      await sendNotification({
        userId: String(hod._id),
        title: "Paper ready for HOD approval",
        message: `The final version of "${paper.courseName}" has been submitted by the lecturer and is ready for your final approval before printing.`,
        emailData: { email: hod.email, name: hod.name },
        actionText: "Approve Paper",
        actionUrl: `/dashboard/approval/${paper._id}`
      });
    }

    res.json({ message: "Sent to HOD with original PDF and examiner-approved final PDF", paper });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// -----------------------------
// Mark paper as printed (approved → printed)
// -----------------------------
export const markAsPrinted = async (req, res) => {
  try {
    const paper = await Paper.findById(req.params.id);
    if (!paper) return res.status(404).json({ message: "Paper not found" });

    if (paper.status !== "approved") return res.status(400).json({ message: "Only approved papers can be printed" });

    paper.status = "printed";
    await paper.save();

    const lecturer = await User.findById(paper.lecturerId).select("email name").lean();
    await sendNotification({
      userId: paper.lecturerId || "",
      title: "Paper printed",
      message: `The exam paper for "${paper.courseName}" has been successfully printed and securely stored for the examination.`,
      emailData: lecturer ? { email: lecturer.email, name: lecturer.name } : null,
      actionText: "View History",
      actionUrl: `/dashboard/papers/${paper._id}`
    });

    res.json({ message: "Paper marked as printed", paper });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// -----------------------------
// Get courses filtered by department and optional year/semester
// Used for examiner registration
// -----------------------------
export const getCoursesByDepartment = async (req, res) => {
  try {
    const { department, year, semester } = req.query;

    if (!department) {
      return res.status(400).json({ message: "Department is required" });
    }

    // Static course data (same as frontend)
    const COURSES = [
      // Computer Science - 1st Year - 1st Semester
      { code: "CO1121", name: "Basic Mathematics for Computing", department: "Computer Science", year: "1st Year", semester: "1st Semester" },
      { code: "CO1122", name: "Basic Computer Programming", department: "Computer Science", year: "1st Year", semester: "1st Semester" },
      { code: "CO1112", name: "Practical work on CO1122", department: "Computer Science", year: "1st Year", semester: "1st Semester" },
      { code: "CO1123", name: "Formal Methods for Problem Solving", department: "Computer Science", year: "1st Year", semester: "1st Semester" },
      { code: "CO1124", name: "Computer Systems & PC Applications", department: "Computer Science", year: "1st Year", semester: "1st Semester" },
      { code: "CO1114", name: "Practical work on CO1124", department: "Computer Science", year: "1st Year", semester: "1st Semester" },
      { code: "CO1125", name: "Statistics for Science and Technology", department: "Computer Science", year: "1st Year", semester: "1st Semester" },
      { code: "CO1115", name: "Practical work on CO1125", department: "Computer Science", year: "1st Year", semester: "1st Semester" },
      { code: "CO1126", name: "Management Information System", department: "Computer Science", year: "1st Year", semester: "1st Semester" },
      { code: "GEP - I", name: "General English Proficiency - I", department: "Computer Science", year: "1st Year", semester: "1st Semester" },
      // 1st Year - 2nd Semester
      { code: "CO1221", name: "Systems Analysis & Design", department: "Computer Science", year: "1st Year", semester: "2nd Semester" },
      { code: "CO1222", name: "Data Structures & Algorithms", department: "Computer Science", year: "1st Year", semester: "2nd Semester" },
      { code: "CO1212", name: "Practical work on CO1222", department: "Computer Science", year: "1st Year", semester: "2nd Semester" },
      { code: "CO1223", name: "Data Base Management Systems", department: "Computer Science", year: "1st Year", semester: "2nd Semester" },
      { code: "CO1213", name: "Practical work on CO1223", department: "Computer Science", year: "1st Year", semester: "2nd Semester" },
      { code: "CO1224", name: "MultiMedia & HyperMedia Development", department: "Computer Science", year: "1st Year", semester: "2nd Semester" },
      { code: "CO1214", name: "Practical work on CO1224", department: "Computer Science", year: "1st Year", semester: "2nd Semester" },
      { code: "CO1225", name: "Computer Architecture", department: "Computer Science", year: "1st Year", semester: "2nd Semester" },
      { code: "CO1226", name: "Social Harmony", department: "Computer Science", year: "1st Year", semester: "2nd Semester" },
      // 2nd Year - 1st Semester
      { code: "CO2121", name: "Advanced Mathematics for Computing", department: "Computer Science", year: "2nd Year", semester: "1st Semester" },
      { code: "CO2122", name: "Operating Systems", department: "Computer Science", year: "2nd Year", semester: "1st Semester" },
      { code: "CO2112", name: "Practical work on CO2122", department: "Computer Science", year: "2nd Year", semester: "1st Semester" },
      { code: "CO2123", name: "Software Engineering", department: "Computer Science", year: "2nd Year", semester: "1st Semester" },
      { code: "CO2124", name: "Internet and Web Design", department: "Computer Science", year: "2nd Year", semester: "1st Semester" },
      { code: "CO2114", name: "Practical work on CO2124", department: "Computer Science", year: "2nd Year", semester: "1st Semester" },
      { code: "CO2125", name: "Object Oriented Programming", department: "Computer Science", year: "2nd Year", semester: "1st Semester" },
      { code: "CO2115", name: "Practical work on CO2125", department: "Computer Science", year: "2nd Year", semester: "1st Semester" },
      { code: "CO2126", name: "Sri Lankan Studies", department: "Computer Science", year: "2nd Year", semester: "1st Semester" },
      { code: "GEP - III", name: "General English Proficiency - III", department: "Computer Science", year: "2nd Year", semester: "1st Semester" },
      // 2nd Year - 2nd Semester
      { code: "CO2221", name: "Data Communication Systems", department: "Computer Science", year: "2nd Year", semester: "2nd Semester" },
      { code: "CO2222", name: "Visual System Development Tools", department: "Computer Science", year: "2nd Year", semester: "2nd Semester" },
      { code: "CO22212", name: "Practical work on CO2222", department: "Computer Science", year: "2nd Year", semester: "2nd Semester" },
      { code: "CO2223", name: "Computer Graphics", department: "Computer Science", year: "2nd Year", semester: "2nd Semester" },
      { code: "CO2213", name: "Practical work on CO2223", department: "Computer Science", year: "2nd Year", semester: "2nd Semester" },
      { code: "CO2224", name: "Human Computer Interaction", department: "Computer Science", year: "2nd Year", semester: "2nd Semester" },
      { code: "CO2214", name: "Practical work on CO2224", department: "Computer Science", year: "2nd Year", semester: "2nd Semester" },
      { code: "CO2225", name: "Software Management Techniques", department: "Computer Science", year: "2nd Year", semester: "2nd Semester" },
      { code: "CO2226", name: "Automata Theory", department: "Computer Science", year: "2nd Year", semester: "2nd Semester" },
      // 3rd Year - 1st Semester
      { code: "CS3121", name: "Logic Programming & Expert Systems", department: "Computer Science", year: "3rd Year", semester: "1st Semester" },
      { code: "CS3111", name: "Practical work on CS3121", department: "Computer Science", year: "3rd Year", semester: "1st Semester" },
      { code: "CS3122", name: "Advanced Database Management Systems", department: "Computer Science", year: "3rd Year", semester: "1st Semester" },
      { code: "CS3112", name: "Practical work on CS3122", department: "Computer Science", year: "3rd Year", semester: "1st Semester" },
      { code: "CS3123", name: "Systems & Network Administration", department: "Computer Science", year: "3rd Year", semester: "1st Semester" },
      { code: "CS3113", name: "Practical work on CS3123", department: "Computer Science", year: "3rd Year", semester: "1st Semester" },
      { code: "CS3124", name: "Data Security", department: "Computer Science", year: "3rd Year", semester: "1st Semester" },
      { code: "CS3114", name: "Practical work on CS3124", department: "Computer Science", year: "3rd Year", semester: "1st Semester" },
      { code: "CS3135", name: "Theory of Computing", department: "Computer Science", year: "3rd Year", semester: "1st Semester" },
      { code: "EC3101", name: "Foundations of Management", department: "Computer Science", year: "3rd Year", semester: "1st Semester" },

      // Physical Science - 1st Year
      { code: "PS1121", name: "Classical Mechanics", department: "Physical Science", year: "1st Year", semester: "1st Semester" },
      { code: "PS1122", name: "General Chemistry", department: "Physical Science", year: "1st Year", semester: "1st Semester" },
      { code: "PS1221", name: "Thermodynamics", department: "Physical Science", year: "1st Year", semester: "2nd Semester" },
      // Physical Science - 2nd Year
      { code: "PS2121", name: "Electromagnetism", department: "Physical Science", year: "2nd Year", semester: "1st Semester" },
      { code: "PS2122", name: "Organic Chemistry", department: "Physical Science", year: "2nd Year", semester: "1st Semester" },
      { code: "PS2221", name: "Quantum Mechanics", department: "Physical Science", year: "2nd Year", semester: "2nd Semester" },
      // Physical Science - 3rd Year
      { code: "PS3121", name: "Statistical Mechanics", department: "Physical Science", year: "3rd Year", semester: "1st Semester" },
      { code: "PS3122", name: "Physical Chemistry", department: "Physical Science", year: "3rd Year", semester: "1st Semester" },
      { code: "PS3221", name: "Nuclear Physics", department: "Physical Science", year: "3rd Year", semester: "2nd Semester" },
    ];

    // Filter courses by department
    let filteredCourses = COURSES.filter(course => course.department === department);

    // Extract unique years for the department
    let uniqueYears = [...new Set(filteredCourses.map(course => course.year))].sort();

    // Extract unique semesters for the department
    let uniqueSemesters = [...new Set(filteredCourses.map(course => course.semester))].sort();

    // Filter courses based on year and semester if provided
    if (year && semester) {
      filteredCourses = filteredCourses.filter(course =>
        course.year === year && course.semester === semester
      );
    } else if (year) {
      filteredCourses = filteredCourses.filter(course => course.year === year);
    }

    // Extract unique courses (names) from filtered results
    let uniqueCourses = [...new Set(filteredCourses.map(course => course.name))].sort();

    res.json({
      years: uniqueYears,
      semesters: uniqueSemesters,
      courses: uniqueCourses,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
